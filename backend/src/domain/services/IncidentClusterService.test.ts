import { beforeEach, describe, expect, it } from "vitest";
import { FakeLlmService } from "../../test/FakeLlmService.js";
import { InMemoryClusterJobRepository } from "../../test/InMemoryClusterJobRepository.js";
import { InMemoryIncidentClusterRepository } from "../../test/InMemoryIncidentClusterRepository.js";
import { InMemoryIncidentRepository } from "../../test/InMemoryIncidentRepository.js";
import { InMemoryNotificationRepository } from "../../test/InMemoryNotificationRepository.js";
import { InMemoryUserRepository } from "../../test/InMemoryUserRepository.js";
import { ForbiddenError, ServiceUnavailableError } from "../errors.js";
import {
  IncidentClusteringService,
  RECLUSTER_SUGGEST_COOLDOWN_MS,
  RECLUSTER_SUGGEST_THRESHOLD,
} from "./IncidentClusteringService.js";
import { IncidentClusterService } from "./IncidentClusterService.js";
import type { Incident } from "../entities/Incident.js";
import type { User } from "../entities/User.js";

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

function makeUser(id: string, role: User["role"]): User {
  return {
    id,
    email: `${id}@example.com`,
    passwordHash: "hash",
    name: id,
    role,
  };
}

describe("IncidentClusterService", () => {
  let clusters: InMemoryIncidentClusterRepository;
  let jobs: InMemoryClusterJobRepository;
  let incidents: InMemoryIncidentRepository;
  let users: InMemoryUserRepository;
  let notifications: InMemoryNotificationRepository;
  let llm: FakeLlmService;
  let service: IncidentClusterService;
  let pendingWork: Array<() => Promise<void>>;

  const admin = { userId: "admin-1", role: "ADMIN" as const };
  const citizen = { userId: "citizen-1", role: "CITIZEN" as const };

  beforeEach(() => {
    clusters = new InMemoryIncidentClusterRepository();
    jobs = new InMemoryClusterJobRepository();
    incidents = new InMemoryIncidentRepository();
    users = new InMemoryUserRepository();
    notifications = new InMemoryNotificationRepository();
    users.seed(makeUser("admin-1", "ADMIN"));
    users.seed(makeUser("admin-2", "ADMIN"));
    users.seed(makeUser("tech-lead-1", "TECH_LEAD"));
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
      users,
      notifications,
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

  function clusterDefaultIncidents(): void {
    clusters.seedCluster(
      {
        id: "defaults",
        summary: "Ya agrupadas",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      ["i1", "i2", "i3", "i4", "i5", "i6"],
    );
  }

  function seedUngrouped(count: number): Incident[] {
    const seeded: Incident[] = [];
    for (let i = 1; i <= count; i += 1) {
      const id = `u${i}`;
      const incident = makeIncident(id);
      incidents.seed(incident);
      clusters.seedIncident({
        id: incident.id,
        title: incident.title,
        address: incident.address,
        status: incident.status,
        createdAt: incident.createdAt,
      });
      seeded.push(incident);
    }
    return seeded;
  }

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

  it("does not suggest recluster below threshold", async () => {
    clusterDefaultIncidents();
    seedUngrouped(RECLUSTER_SUGGEST_THRESHOLD - 1);

    await service.maybeSuggestRecluster("u1", "citizen-1");

    expect(await notifications.listByUser("admin-1")).toHaveLength(0);
    expect(await notifications.listByUser("admin-2")).toHaveLength(0);
    expect(await notifications.listByUser("tech-lead-1")).toHaveLength(0);
  });

  it("suggests recluster at threshold to admins and tech leads except actor", async () => {
    clusterDefaultIncidents();
    seedUngrouped(RECLUSTER_SUGGEST_THRESHOLD);

    await service.maybeSuggestRecluster("u1", "admin-1");

    const admin1 = await notifications.listByUser("admin-1");
    const admin2 = await notifications.listByUser("admin-2");
    const techLead = await notifications.listByUser("tech-lead-1");
    expect(admin1).toHaveLength(0);
    expect(admin2).toHaveLength(1);
    expect(admin2[0]?.type).toBe("RECLUSTER_SUGGESTED");
    expect(admin2[0]?.incidentId).toBe("u1");
    expect(admin2[0]?.message).toContain(
      `${RECLUSTER_SUGGEST_THRESHOLD} incidencias sin agrupar`,
    );
    expect(techLead).toHaveLength(1);
    expect(techLead[0]?.type).toBe("RECLUSTER_SUGGESTED");
  });

  it("does not suggest recluster when a job is pending", async () => {
    clusterDefaultIncidents();
    seedUngrouped(RECLUSTER_SUGGEST_THRESHOLD);
    jobs.seed({
      id: "job-active",
      status: "PENDING",
      createdById: "admin-1",
      incidentIds: [],
      error: null,
      result: null,
      createdAt: new Date(),
      startedAt: null,
      completedAt: null,
    });

    await service.maybeSuggestRecluster("u1", "citizen-1");

    expect(await notifications.listByUser("admin-1")).toHaveLength(0);
  });

  it("does not suggest recluster when a job is running", async () => {
    clusterDefaultIncidents();
    seedUngrouped(RECLUSTER_SUGGEST_THRESHOLD);
    jobs.seed({
      id: "job-running",
      status: "RUNNING",
      createdById: "admin-1",
      incidentIds: [],
      error: null,
      result: null,
      createdAt: new Date(),
      startedAt: new Date(),
      completedAt: null,
    });

    await service.maybeSuggestRecluster("u1", "citizen-1");

    expect(await notifications.listByUser("admin-2")).toHaveLength(0);
  });

  it("does not suggest recluster within cooldown", async () => {
    clusterDefaultIncidents();
    seedUngrouped(RECLUSTER_SUGGEST_THRESHOLD);
    notifications.seed({
      id: "n-old",
      userId: "admin-2",
      type: "RECLUSTER_SUGGESTED",
      incidentId: "u1",
      message: "prev",
      readAt: null,
      createdAt: new Date(Date.now() - RECLUSTER_SUGGEST_COOLDOWN_MS / 2),
    });

    await service.maybeSuggestRecluster("u1", "citizen-1");

    expect(await notifications.listByUser("admin-1")).toHaveLength(0);
    expect(await notifications.listByUser("tech-lead-1")).toHaveLength(0);
  });

  it("suggests recluster after cooldown expires", async () => {
    clusterDefaultIncidents();
    seedUngrouped(RECLUSTER_SUGGEST_THRESHOLD);
    notifications.seed({
      id: "n-old",
      userId: "admin-2",
      type: "RECLUSTER_SUGGESTED",
      incidentId: "u1",
      message: "prev",
      readAt: null,
      createdAt: new Date(Date.now() - RECLUSTER_SUGGEST_COOLDOWN_MS - 1),
    });

    await service.maybeSuggestRecluster("u1", "citizen-1");

    expect(await notifications.listByUser("admin-1")).toHaveLength(1);
    expect(await notifications.listByUser("admin-2")).toHaveLength(2);
    expect(await notifications.listByUser("tech-lead-1")).toHaveLength(1);
  });

  it("onIncidentCreated does not suggest when attach drops below threshold", async () => {
    clusterDefaultIncidents();
    const ungrouped = seedUngrouped(RECLUSTER_SUGGEST_THRESHOLD);
    const trigger = ungrouped[ungrouped.length - 1]!;
    llm.setResponse(JSON.stringify({ clusterIds: ["defaults"] }));

    await service.onIncidentCreated(trigger, "citizen-1");

    expect(await clusters.hasMember("defaults", trigger.id)).toBe(true);
    expect(await notifications.listByUser("admin-1")).toHaveLength(0);
  });

  it("maybeSuggestRecluster swallows notification errors", async () => {
    clusterDefaultIncidents();
    seedUngrouped(RECLUSTER_SUGGEST_THRESHOLD);
    const broken = new InMemoryNotificationRepository();
    broken.findLatestByType = async () => {
      throw new Error("boom");
    };
    const resilient = new IncidentClusterService(
      clusters,
      jobs,
      incidents,
      new IncidentClusteringService(llm),
      users,
      broken,
    );

    await expect(
      resilient.maybeSuggestRecluster("u1", "citizen-1"),
    ).resolves.toBeUndefined();
  });
});
