import { beforeEach, describe, expect, it } from "vitest";
import { FakeLlmService } from "../../test/FakeLlmService.js";
import { InMemoryClusterJobRepository } from "../../test/InMemoryClusterJobRepository.js";
import { InMemoryIncidentClusterRepository } from "../../test/InMemoryIncidentClusterRepository.js";
import { InMemoryIncidentRepository } from "../../test/InMemoryIncidentRepository.js";
import { ForbiddenError, ServiceUnavailableError } from "../errors.js";
import { IncidentClusteringService } from "./IncidentClusteringService.js";
import { IncidentClusterService } from "./IncidentClusterService.js";
import type { Incident } from "../entities/Incident.js";

function makeIncident(
  id: string,
  overrides: Partial<Incident> = {},
): Incident {
  const now = new Date("2026-09-01T10:00:00.000Z");
  return {
    id,
    title: `Title ${id}`,
    description: `Description ${id}`,
    address: "Calle Mayor",
    latitude: null,
    longitude: null,
    status: "OPEN",
    priority: "MEDIUM",
    categoryId: null,
    reporterId: "citizen-1",
    assigneeId: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("IncidentClusterService", () => {
  let clusters: InMemoryIncidentClusterRepository;
  let jobs: InMemoryClusterJobRepository;
  let incidents: InMemoryIncidentRepository;
  let llm: FakeLlmService;
  let service: IncidentClusterService;
  let pendingWork: Array<() => Promise<void>>;

  const admin = { userId: "admin-1", role: "ADMIN" as const };
  const citizen = { userId: "citizen-1", role: "CITIZEN" as const };

  beforeEach(() => {
    clusters = new InMemoryIncidentClusterRepository();
    jobs = new InMemoryClusterJobRepository();
    incidents = new InMemoryIncidentRepository();
    llm = new FakeLlmService(
      JSON.stringify({
        groups: [
          {
            incidentIds: ["i1", "i2", "i3", "i4", "i5"],
            summary: "Cinco baches en Calle Mayor.",
          },
        ],
      }),
    );
    pendingWork = [];
    service = new IncidentClusterService(
      clusters,
      jobs,
      incidents,
      new IncidentClusteringService(llm),
      (work) => {
        pendingWork.push(work);
      },
    );

    for (const id of ["i1", "i2", "i3", "i4", "i5", "i6"]) {
      const incident = makeIncident(id);
      incidents.seed(incident);
      clusters.seedIncident({
        id: incident.id,
        title: incident.title,
        address: incident.address,
        status: incident.status,
        createdAt: incident.createdAt,
      });
    }
  });

  async function flushJobs(): Promise<void> {
    const work = [...pendingWork];
    pendingWork = [];
    for (const task of work) {
      await task();
    }
  }

  it("forbids non-admin list", async () => {
    await expect(service.list(citizen)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("lists clusters for admin", async () => {
    clusters.seedCluster(
      {
        id: "c1",
        summary: "Resumen",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      ["i1", "i2"],
    );

    const result = await service.list(admin);

    expect(result).toHaveLength(1);
    expect(result[0]?.memberCount).toBe(2);
    expect(result[0]?.summary).toBe("Resumen");
  });

  it("enqueues recluster job and creates clusters asynchronously", async () => {
    const job = await service.enqueueRecluster(admin, [
      "i1",
      "i2",
      "i3",
      "i4",
      "i5",
    ]);

    expect(job.status).toBe("PENDING");
    expect(pendingWork).toHaveLength(1);

    await flushJobs();

    const done = await service.getJob(admin, job.id);
    expect(done.status).toBe("COMPLETED");
    expect(done.result).toEqual({ created: 1, attached: 0 });

    const listed = await service.list(admin);
    expect(listed).toHaveLength(1);
    expect(listed[0]?.summary).toContain("baches");
  });

  it("creates three seed-like theme groups when the LLM returns them", async () => {
    const themes = [
      {
        prefix: "pothole",
        ids: ["p1", "p2", "p3", "p4", "p5", "p6"],
        summary: "Seis baches en Calle Mayor.",
      },
      {
        prefix: "light",
        ids: ["l1", "l2", "l3", "l4", "l5"],
        summary: "Cinco farolas apagadas en Plaza de España.",
      },
      {
        prefix: "waste",
        ids: ["w1", "w2", "w3", "w4", "w5"],
        summary: "Cinco residuos en Paseo Estación.",
      },
    ];

    for (const theme of themes) {
      for (const id of theme.ids) {
        const incident = makeIncident(id, {
          title: `${theme.prefix} ${id}`,
          description: `Demo ${theme.prefix}`,
        });
        incidents.seed(incident);
        clusters.seedIncident({
          id: incident.id,
          title: incident.title,
          address: incident.address,
          status: incident.status,
          createdAt: incident.createdAt,
        });
      }
    }

    llm.setResponse(
      JSON.stringify({
        attachments: [],
        groups: themes.map((theme) => ({
          incidentIds: theme.ids,
          summary: theme.summary,
        })),
      }),
    );

    const job = await service.enqueueRecluster(admin);
    await flushJobs();

    const done = await service.getJob(admin, job.id);
    expect(done.status).toBe("COMPLETED");
    expect(done.result).toEqual({ created: 3, attached: 0 });
    expect(await service.list(admin)).toHaveLength(3);

    const systemContent = llm.lastMessages.find(
      (m) => m.role === "system",
    )?.content;
    expect(systemContent).toMatch(/Find EVERY distinct theme/i);
    expect(systemContent).toMatch(/no existing clusters/i);
  });

  it("excludes already clustered incidents from recluster candidates", async () => {
    clusters.seedCluster(
      {
        id: "c1",
        summary: "Ya agrupados",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      ["i1", "i2", "i3", "i4", "i5"],
    );
    llm.setResponse(
      JSON.stringify({
        attachments: [{ incidentId: "i6", clusterIds: ["c1"] }],
        groups: [],
      }),
    );

    const job = await service.enqueueRecluster(admin, [
      "i1",
      "i2",
      "i3",
      "i4",
      "i5",
      "i6",
    ]);
    await flushJobs();

    const userContent = llm.lastMessages.find((m) => m.role === "user")?.content;
    expect(userContent).toContain("i6");
    expect(userContent).not.toMatch(/- i1 \|/);
    expect(userContent).toContain("Ya agrupados");

    const done = await service.getJob(admin, job.id);
    expect(done.status).toBe("COMPLETED");
    expect(done.result).toEqual({ created: 0, attached: 1 });
    expect(await clusters.hasMember("c1", "i6")).toBe(true);
  });

  it("skips creating a group that heavily overlaps an existing cluster", async () => {
    llm.setResponse(
      JSON.stringify({
        groups: [
          {
            incidentIds: ["i1", "i2", "i3", "i4", "i5"],
            summary: "Primer grupo de baches.",
          },
          {
            incidentIds: ["i1", "i2", "i3", "i4", "i5"],
            summary: "Duplicado del mismo grupo.",
          },
        ],
      }),
    );

    const job = await service.enqueueRecluster(admin, [
      "i1",
      "i2",
      "i3",
      "i4",
      "i5",
    ]);
    await flushJobs();

    const done = await service.getJob(admin, job.id);
    expect(done.result).toEqual({ created: 1, attached: 0 });
    expect(await service.list(admin)).toHaveLength(1);
  });

  it("fails recluster when LLM unavailable", async () => {
    llm.setAvailable(false);

    await expect(service.enqueueRecluster(admin)).rejects.toBeInstanceOf(
      ServiceUnavailableError,
    );
  });

  it("stores a clear rate-limit message when the LLM returns 429 TPM", async () => {
    llm.setError(
      new Error(
        '429 {"error":{"message":"Rate limit reached on tokens per minute (TPM): Limit 8000","code":"rate_limit_exceeded"}}',
      ),
    );

    const job = await service.enqueueRecluster(admin, [
      "i1",
      "i2",
      "i3",
      "i4",
      "i5",
    ]);
    await flushJobs();

    const done = await service.getJob(admin, job.id);
    expect(done.status).toBe("FAILED");
    expect(done.error).toMatch(/límite temporal de uso de la IA/i);
    expect(done.error).toMatch(/espera un rato/i);
  });

  it("adds member and regenerates summary when size reaches 5", async () => {
    clusters.seedCluster(
      {
        id: "c1",
        summary: "Viejo",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      ["i1", "i2", "i3", "i4"],
    );
    llm.setResponse(JSON.stringify({ summary: "Nuevo resumen de cinco." }));

    const result = await service.addMember(admin, "c1", "i5");

    expect(result.memberCount).toBe(5);
    expect(result.summary).toBe("Nuevo resumen de cinco.");
  });

  it("moves member from another cluster instead of joining both", async () => {
    clusters.seedCluster(
      {
        id: "c1",
        summary: "Origen",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      ["i1", "i2"],
    );
    clusters.seedCluster(
      {
        id: "c2",
        summary: "Destino",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      ["i3"],
    );

    await service.addMember(admin, "c2", "i1");

    expect(await clusters.hasMember("c1", "i1")).toBe(false);
    expect(await clusters.hasMember("c2", "i1")).toBe(true);
    expect(await clusters.findClusterIdByIncidentId("i1")).toBe("c2");
  });

  it("deletes the source cluster when move leaves it empty", async () => {
    clusters.seedCluster(
      {
        id: "c1",
        summary: "Solo uno",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      ["i1"],
    );
    clusters.seedCluster(
      {
        id: "c2",
        summary: "Destino",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      ["i2"],
    );

    await service.addMember(admin, "c2", "i1");

    expect(await clusters.findByIdWithMembers("c1")).toBeNull();
    expect(await clusters.hasMember("c2", "i1")).toBe(true);
  });

  it("removes member but keeps summary", async () => {
    clusters.seedCluster(
      {
        id: "c1",
        summary: "Se mantiene",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      ["i1", "i2", "i3", "i4", "i5"],
    );

    const result = await service.removeMember(admin, "c1", "i5");

    expect(result.memberCount).toBe(4);
    expect(result.summary).toBe("Se mantiene");
  });

  it("tryAttachNewIncident joins at most one suggested cluster", async () => {
    clusters.seedCluster(
      {
        id: "c1",
        summary: "Baches",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      ["i1", "i2", "i3", "i4", "i5"],
    );
    clusters.seedCluster(
      {
        id: "c2",
        summary: "Farolas",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      ["i6"],
    );
    llm.setResponse(JSON.stringify({ clusterIds: ["c1", "c2"] }));

    const incident = makeIncident("i-new", { id: "i-new" });
    incidents.seed(incident);
    clusters.seedIncident({
      id: incident.id,
      title: incident.title,
      address: incident.address,
      status: incident.status,
      createdAt: incident.createdAt,
    });
    await service.tryAttachNewIncident(incident);

    expect(await clusters.hasMember("c1", "i-new")).toBe(true);
    expect(await clusters.hasMember("c2", "i-new")).toBe(false);
  });

  it("tryAttachNewIncident swallows LLM errors", async () => {
    clusters.seedCluster(
      {
        id: "c1",
        summary: "Baches",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      ["i1"],
    );
    llm.setError(new Error("boom"));

    await expect(
      service.tryAttachNewIncident(makeIncident("i6")),
    ).resolves.toBeUndefined();
  });
});
