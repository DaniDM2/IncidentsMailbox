import { beforeEach, describe, expect, it } from "vitest";
import { FakeLlmService } from "../../test/FakeLlmService.js";
import { NoOpLlmService } from "../../infrastructure/llm/NoOpLlmService.js";
import {
  formatCandidateLine,
  IncidentClusteringService,
  MAX_DESCRIPTION_CHARS,
  truncateDescription,
} from "./IncidentClusteringService.js";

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

  it("returns empty result when LLM is unavailable", async () => {
    const result = await new IncidentClusteringService(
      new NoOpLlmService(),
    ).proposeGroups([
      candidate("a"),
      candidate("b"),
      candidate("c"),
      candidate("d"),
      candidate("e"),
    ]);

    expect(result).toEqual({ groups: [], attachments: [] });
  });

  it("returns empty when fewer than 5 candidates and no existing clusters", async () => {
    const result = await service.proposeGroups([
      candidate("a"),
      candidate("b"),
      candidate("c"),
      candidate("d"),
    ]);

    expect(result).toEqual({ groups: [], attachments: [] });
  });

  it("calls LLM for attachments when candidates are few but existing clusters exist", async () => {
    llm.setResponse(
      JSON.stringify({
        attachments: [{ incidentId: "a", clusterIds: ["c1"] }],
        groups: [],
      }),
    );

    const result = await service.proposeGroups([candidate("a")], [
      { id: "c1", summary: "Baches", memberCount: 5 },
    ]);

    expect(result.attachments).toEqual([
      { incidentId: "a", clusterIds: ["c1"] },
    ]);
    expect(result.groups).toEqual([]);

    const systemContent = llm.lastMessages.find(
      (m) => m.role === "system",
    )?.content;
    expect(systemContent).toMatch(/existing clusters/i);
    expect(systemContent).toMatch(/attachments/i);
  });

  it("keeps group-first instructions when there are no existing clusters", async () => {
    await service.proposeGroups(
      ["a", "b", "c", "d", "e"].map((id) => candidate(id)),
      [],
    );

    const systemContent = llm.lastMessages.find(
      (m) => m.role === "system",
    )?.content;
    expect(systemContent).toMatch(/Find EVERY distinct theme/i);
    expect(systemContent).toMatch(/no existing clusters yet/i);
    expect(systemContent).not.toMatch(/Prefer attaching/i);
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

    expect(result.groups).toEqual([
      {
        incidentIds: ["a", "b", "c", "d", "e"],
        summary:
          "Cinco reportes de baches en Calle Mayor entre el 1 y el 3 de septiembre.",
      },
    ]);
    expect(result.attachments).toEqual([]);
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

    expect(result.groups).toEqual([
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

    expect(result.groups).toEqual([]);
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

    expect(result.groups).toHaveLength(2);
    expect(result.groups[0]?.incidentIds).toContain("e");
    expect(result.groups[1]?.incidentIds).toContain("e");
  });

  it("drops attachments with unknown incident or cluster ids", async () => {
    llm.setResponse(
      JSON.stringify({
        attachments: [
          { incidentId: "a", clusterIds: ["c1", "missing"] },
          { incidentId: "ghost", clusterIds: ["c1"] },
        ],
        groups: [],
      }),
    );

    const result = await service.proposeGroups([candidate("a")], [
      { id: "c1", summary: "Baches", memberCount: 5 },
    ]);

    expect(result.attachments).toEqual([
      { incidentId: "a", clusterIds: ["c1"] },
    ]);
  });

  it("truncates long descriptions in the clustering catalog", async () => {
    const longDesc = "x".repeat(MAX_DESCRIPTION_CHARS + 40);
    await service.proposeGroups([
      {
        ...candidate("a"),
        description: longDesc,
      },
      candidate("b"),
      candidate("c"),
      candidate("d"),
      candidate("e"),
    ]);

    const userContent = llm.lastMessages.find((m) => m.role === "user")?.content;
    expect(userContent).toBeDefined();
    expect(userContent).toContain("…");
    expect(userContent).not.toContain(longDesc);
    expect(userContent).toContain("2026-09-01");
    expect(userContent).not.toContain("2026-09-01T10:00:00.000Z");
  });

  it("formatCandidateLine uses short date and truncated description", () => {
    const line = formatCandidateLine({
      id: "a",
      title: "T",
      address: "Calle",
      createdAt: new Date("2026-09-01T10:00:00.000Z"),
      description: "y".repeat(MAX_DESCRIPTION_CHARS + 10),
    });

    expect(line).toBe(
      `- a | T | Calle | 2026-09-01 | ${"y".repeat(MAX_DESCRIPTION_CHARS)}…`,
    );
    expect(truncateDescription("short")).toBe("short");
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
