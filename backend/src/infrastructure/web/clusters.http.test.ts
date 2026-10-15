import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { JwtTokenService } from "../auth/JwtTokenService.js";
import { FakeFileStorage } from "../../test/FakeFileStorage.js";
import { FakeLlmService } from "../../test/FakeLlmService.js";
import { FakePasswordHasher } from "../../test/FakePasswordHasher.js";
import { InMemoryClusterJobRepository } from "../../test/InMemoryClusterJobRepository.js";
import { InMemoryIncidentAttachmentRepository } from "../../test/InMemoryIncidentAttachmentRepository.js";
import { InMemoryIncidentCategoryRepository } from "../../test/InMemoryIncidentCategoryRepository.js";
import { InMemoryIncidentClusterRepository } from "../../test/InMemoryIncidentClusterRepository.js";
import { InMemoryIncidentRepository } from "../../test/InMemoryIncidentRepository.js";
import { InMemoryNotificationRepository } from "../../test/InMemoryNotificationRepository.js";
import { InMemoryUserRepository } from "../../test/InMemoryUserRepository.js";
import { demoUsers, seedDemoUsers } from "../../test/users.js";
import type { Incident } from "../../domain/entities/Incident.js";
import type { Role } from "../../domain/entities/User.js";

const JWT_SECRET = "test-secret-for-clusters";

describe("clusters HTTP", () => {
  let users: InMemoryUserRepository;
  let incidents: InMemoryIncidentRepository;
  let categories: InMemoryIncidentCategoryRepository;
  let attachments: InMemoryIncidentAttachmentRepository;
  let notifications: InMemoryNotificationRepository;
  let clusters: InMemoryIncidentClusterRepository;
  let jobs: InMemoryClusterJobRepository;
  let files: FakeFileStorage;
  let llm: FakeLlmService;
  let tokens: JwtTokenService;
  let pendingWork: Array<() => Promise<void>>;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    users = new InMemoryUserRepository();
    incidents = new InMemoryIncidentRepository();
    categories = new InMemoryIncidentCategoryRepository();
    attachments = new InMemoryIncidentAttachmentRepository();
    notifications = new InMemoryNotificationRepository();
    clusters = new InMemoryIncidentClusterRepository();
    jobs = new InMemoryClusterJobRepository();
    files = new FakeFileStorage();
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
    tokens = new JwtTokenService(JWT_SECRET);
    pendingWork = [];

    seedDemoUsers(users, ["citizen", "admin", "techLead"]);

    const now = new Date("2026-09-01T10:00:00.000Z");
    for (const id of ["i1", "i2", "i3", "i4", "i5"]) {
      const incident: Incident = {
        id,
        title: `Bache ${id}`,
        description: "Hay un bache",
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
      };
      incidents.seed(incident);
      clusters.seedIncident({
        id: incident.id,
        title: incident.title,
        address: incident.address,
        status: incident.status,
        createdAt: incident.createdAt,
      });
    }

    app = createApp({
      userRepository: users,
      incidentRepository: incidents,
      incidentCategoryRepository: categories,
      incidentAttachmentRepository: attachments,
      notificationRepository: notifications,
      incidentClusterRepository: clusters,
      clusterJobRepository: jobs,
      fileStorage: files,
      tokenService: tokens,
      passwordHasher: new FakePasswordHasher(),
      llmService: llm,
      clusterJobRunner: (work) => {
        pendingWork.push(work);
      },
    });
  });

  function cookieFor(userId: string, role: Role) {
    const token = tokens.sign({ sub: userId, role });
    return [`mailbox_token=${token}`];
  }

  async function flushJobs(): Promise<void> {
    const work = [...pendingWork];
    pendingWork = [];
    for (const task of work) {
      await task();
    }
  }

  it("returns 403 for non-admin list", async () => {
    const res = await request(app)
      .get("/api/clusters")
      .set("Cookie", cookieFor(demoUsers.citizen.id, "CITIZEN"));

    expect(res.status).toBe(403);
  });

  it("lists clusters for admin", async () => {
    clusters.seedCluster(
      {
        id: "c1",
        summary: "Resumen admin",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      ["i1", "i2"],
    );

    const res = await request(app)
      .get("/api/clusters")
      .set("Cookie", cookieFor(demoUsers.admin.id, "ADMIN"));

    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].summary).toBe("Resumen admin");
    expect(res.body.items[0].memberCount).toBe(2);
  });

  it("lists clusters for tech lead", async () => {
    clusters.seedCluster(
      {
        id: "c1",
        summary: "Resumen jefe",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      ["i1", "i2"],
    );

    const res = await request(app)
      .get("/api/clusters")
      .set("Cookie", cookieFor(demoUsers.techLead.id, "TECH_LEAD"));

    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
  });

  it("returns 503 when reclustering without LLM", async () => {
    llm.setAvailable(false);

    const res = await request(app)
      .post("/api/clusters/recluster")
      .set("Cookie", cookieFor(demoUsers.admin.id, "ADMIN"))
      .send({});

    expect(res.status).toBe(503);
  });

  it("enqueues recluster and completes job", async () => {
    const res = await request(app)
      .post("/api/clusters/recluster")
      .set("Cookie", cookieFor(demoUsers.admin.id, "ADMIN"))
      .send({ incidentIds: ["i1", "i2", "i3", "i4", "i5"] });

    expect(res.status).toBe(202);
    expect(res.body.status).toBe("PENDING");

    await flushJobs();

    const job = await request(app)
      .get(`/api/clusters/jobs/${res.body.id}`)
      .set("Cookie", cookieFor(demoUsers.admin.id, "ADMIN"));

    expect(job.status).toBe(200);
    expect(job.body.status).toBe("COMPLETED");
    expect(job.body.result.created).toBe(1);

    const list = await request(app)
      .get("/api/clusters")
      .set("Cookie", cookieFor(demoUsers.admin.id, "ADMIN"));

    expect(list.body.items).toHaveLength(1);
  });

  it("adds and removes members", async () => {
    clusters.seedCluster(
      {
        id: "c1",
        summary: "Se mantiene",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      ["i1", "i2", "i3", "i4"],
    );
    llm.setResponse(JSON.stringify({ summary: "Actualizado a cinco." }));

    const added = await request(app)
      .post("/api/clusters/c1/members")
      .set("Cookie", cookieFor(demoUsers.admin.id, "ADMIN"))
      .send({ incidentId: "i5" });

    expect(added.status).toBe(200);
    expect(added.body.memberCount).toBe(5);
    expect(added.body.summary).toBe("Actualizado a cinco.");

    const removed = await request(app)
      .delete("/api/clusters/c1/members/i5")
      .set("Cookie", cookieFor(demoUsers.admin.id, "ADMIN"));

    expect(removed.status).toBe(200);
    expect(removed.body.memberCount).toBe(4);
    expect(removed.body.summary).toBe("Actualizado a cinco.");
  });
});
