import { beforeEach, describe, expect, it } from "vitest";
import { FakeLlmService } from "../../test/FakeLlmService.js";
import { NoOpLlmService } from "../../infrastructure/llm/NoOpLlmService.js";
import { IncidentClusteringService } from "./IncidentClusteringService.js";

function candidate(id: string, title = `Incidencia ${id}`) {
  return {
    id,
    title,
    description: `Desc ${id}`,
    address: "Calle Mayor",
    createdAt: new Date("2026-09-01T10:00:00.000Z"),
  };
}

describe("IncidentClusteringService", () => {
  let llm: FakeLlmService;
  let service: IncidentClusteringService;

  beforeEach(() => {
    llm = new FakeLlmService(
      JSON.stringify({
        groups: [
          {
            incidentIds: ["a", "b", "c", "d", "e"],
            summary:
              "Cinco reportes de baches en Calle Mayor entre el 1 y el 3 de septiembre.",
          },
        ],
      }),
    );
    service = new IncidentClusteringService(llm);
  });

  it("returns empty groups when LLM is unavailable", async () => {
    const result = await new IncidentClusteringService(
      new NoOpLlmService(),
    ).proposeGroups([
      candidate("a"),
      candidate("b"),
      candidate("c"),
      candidate("d"),
      candidate("e"),
    ]);

    expect(result).toEqual([]);
  });

  it("returns empty when fewer than 5 candidates", async () => {
    const result = await service.proposeGroups([
      candidate("a"),
      candidate("b"),
      candidate("c"),
      candidate("d"),
    ]);

    expect(result).toEqual([]);
  });

  it("parses valid groups of at least 5 known ids", async () => {
    const result = await service.proposeGroups([
      candidate("a"),
      candidate("b"),
      candidate("c"),
      candidate("d"),
      candidate("e"),
      candidate("f"),
    ]);

    expect(result).toEqual([
      {
        incidentIds: ["a", "b", "c", "d", "e"],
        summary:
          "Cinco reportes de baches en Calle Mayor entre el 1 y el 3 de septiembre.",
      },
    ]);
  });

  it("normalizes alternate LLM shapes with incidents[] and name", async () => {
    llm.setResponse(
      JSON.stringify({
        groups: [
          {
            name: "Road Surface Issues",
            incidents: [
              { id: "a", title: "Bache" },
              { id: "b", title: "Otro" },
              { id: "c", title: "Socavón" },
              { id: "d", title: "Hundimiento" },
              { id: "e", title: "Bache 2" },
              { id: "f", title: "Bache 3" },
            ],
          },
        ],
      }),
    );

    const result = await service.proposeGroups(
      ["a", "b", "c", "d", "e", "f"].map((id) => candidate(id)),
    );

    expect(result).toEqual([
      {
        incidentIds: ["a", "b", "c", "d", "e", "f"],
        summary: "Road Surface Issues",
      },
    ]);
  });

  it("rethrows when structured LLM invocation fails without recoverable output", async () => {
    llm.setError(new Error("Groq timeout"));

    await expect(
      service.proposeGroups(
        ["a", "b", "c", "d", "e"].map((id) => candidate(id)),
      ),
    ).rejects.toThrow("Groq timeout");
  });

  it("drops groups smaller than 5 after filtering unknown ids", async () => {
    llm.setResponse(
      JSON.stringify({
        groups: [
          {
            incidentIds: ["a", "b", "c", "d", "unknown"],
            summary: "Grupo inválido",
          },
        ],
      }),
    );

    const result = await service.proposeGroups([
      candidate("a"),
      candidate("b"),
      candidate("c"),
      candidate("d"),
      candidate("e"),
    ]);

    expect(result).toEqual([]);
  });

  it("allows the same incident in multiple groups", async () => {
    llm.setResponse(
      JSON.stringify({
        groups: [
          {
            incidentIds: ["a", "b", "c", "d", "e"],
            summary: "Grupo uno",
          },
          {
            incidentIds: ["e", "f", "g", "h", "i"],
            summary: "Grupo dos",
          },
        ],
      }),
    );

    const result = await service.proposeGroups(
      ["a", "b", "c", "d", "e", "f", "g", "h", "i"].map((id) => candidate(id)),
    );

    expect(result).toHaveLength(2);
    expect(result[0]?.incidentIds).toContain("e");
    expect(result[1]?.incidentIds).toContain("e");
  });

  it("suggests only known cluster ids for attachment", async () => {
    llm.setResponse(JSON.stringify({ clusterIds: ["c1", "missing"] }));

    const result = await service.suggestClustersForIncident(
      {
        title: "Bache",
        description: "Otro bache",
        address: "Calle Mayor",
        createdAt: new Date(),
      },
      [
        { id: "c1", summary: "Baches", memberCount: 5 },
        { id: "c2", summary: "Basura", memberCount: 6 },
      ],
    );

    expect(result).toEqual(["c1"]);
  });

  it("generateSummary returns trimmed summary text", async () => {
    llm.setResponse(JSON.stringify({ summary: "  Resumen útil  " }));

    const result = await service.generateSummary([
      candidate("a"),
      candidate("b"),
    ]);

    expect(result).toBe("Resumen útil");
  });
});
