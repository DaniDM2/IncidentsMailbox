import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { JwtTokenService } from "../auth/JwtTokenService.js";
import { FakeFileStorage } from "../../test/FakeFileStorage.js";
import { FakeLlmService } from "../../test/FakeLlmService.js";
import { FakePasswordHasher } from "../../test/FakePasswordHasher.js";
import { InMemoryIncidentAttachmentRepository } from "../../test/InMemoryIncidentAttachmentRepository.js";
import { InMemoryIncidentCategoryRepository } from "../../test/InMemoryIncidentCategoryRepository.js";
import { InMemoryIncidentClusterRepository } from "../../test/InMemoryIncidentClusterRepository.js";
import { InMemoryIncidentCommentRepository } from "../../test/InMemoryIncidentCommentRepository.js";
import { InMemoryIncidentRepository } from "../../test/InMemoryIncidentRepository.js";
import { InMemoryNotificationRepository } from "../../test/InMemoryNotificationRepository.js";
import { InMemoryUserRepository } from "../../test/InMemoryUserRepository.js";
import { demoUsers, seedDemoUsers } from "../../test/users.js";
import type { Role } from "../../domain/entities/User.js";

const JWT_SECRET = "test-secret-for-incidents";

describe("incidents HTTP", () => {
  let users: InMemoryUserRepository;
  let incidents: InMemoryIncidentRepository;
  let categories: InMemoryIncidentCategoryRepository;
  let attachments: InMemoryIncidentAttachmentRepository;
  let comments: InMemoryIncidentCommentRepository;
  let notifications: InMemoryNotificationRepository;
  let clusters: InMemoryIncidentClusterRepository;
  let files: FakeFileStorage;
  let llm: FakeLlmService;
  let tokens: JwtTokenService;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    users = new InMemoryUserRepository();
    incidents = new InMemoryIncidentRepository();
    categories = new InMemoryIncidentCategoryRepository();
    attachments = new InMemoryIncidentAttachmentRepository();
    comments = new InMemoryIncidentCommentRepository();
    notifications = new InMemoryNotificationRepository();
    clusters = new InMemoryIncidentClusterRepository();
    files = new FakeFileStorage();
    llm = new FakeLlmService("pong", false);
    tokens = new JwtTokenService(JWT_SECRET);

    seedDemoUsers(users, ["citizen", "technician", "admin", "techLead"]);

    app = createApp({
      userRepository: users,
      incidentRepository: incidents,
      incidentCategoryRepository: categories,
      incidentAttachmentRepository: attachments,
      incidentCommentRepository: comments,
      notificationRepository: notifications,
      incidentClusterRepository: clusters,
      fileStorage: files,
      tokenService: tokens,
      passwordHasher: new FakePasswordHasher(),
      llmService: llm,
    });
  });

  function cookieFor(userId: string, role: Role) {
    const token = tokens.sign({ sub: userId, role });
    return [`mailbox_token=${token}`];
  }

  it("returns 401 without auth cookie", async () => {
    const res = await request(app).get("/api/incidents");
    expect(res.status).toBe(401);
  });

  it("lets citizens create and list only their incidents", async () => {
    const citizenCookie = cookieFor("citizen-1", "CITIZEN");

    const created = await request(app)
      .post("/api/incidents")
      .set("Cookie", citizenCookie)
      .send({
        title: "Farola rota",
        description: "No enciende",
        address: "Plaza 1",
      });

    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      title: "Farola rota",
      reporterId: "citizen-1",
      status: "OPEN",
    });

    await request(app)
      .post("/api/incidents")
      .set("Cookie", cookieFor("admin-1", "ADMIN"))
      .send({
        title: "Admin issue",
        description: "Desc",
        address: "Calle 2",
        reporterId: "admin-1",
      });

    const list = await request(app)
      .get("/api/incidents")
      .set("Cookie", citizenCookie);

    expect(list.status).toBe(200);
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0].title).toBe("Farola rota");
  });

  it("lets technicians list all incidents", async () => {
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "One",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });
    incidents.seed({
      id: "i2",
      title: "Two",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      priority: "MEDIUM",
      reporterId: "admin-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    const res = await request(app)
      .get("/api/incidents")
      .set("Cookie", cookieFor("tech-1", "TECHNICIAN"));

    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(2);
  });

  it("forbids citizens from viewing foreign incidents", async () => {
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "Other",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      priority: "MEDIUM",
      reporterId: "admin-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    const res = await request(app)
      .get("/api/incidents/i1")
      .set("Cookie", cookieFor("citizen-1", "CITIZEN"));

    expect(res.status).toBe(403);
  });

  it("lets admin update and delete incidents", async () => {
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "Issue",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    const adminCookie = cookieFor("admin-1", "ADMIN");

    const updated = await request(app)
      .patch("/api/incidents/i1")
      .set("Cookie", adminCookie)
      .send({ status: "IN_PROGRESS", assigneeId: "tech-1" });

    expect(updated.status).toBe(200);
    expect(updated.body.status).toBe("IN_PROGRESS");
    expect(updated.body.assigneeId).toBe("tech-1");

    const removed = await request(app)
      .delete("/api/incidents/i1")
      .set("Cookie", adminCookie);

    expect(removed.status).toBe(204);
    expect(await incidents.findById("i1")).toBeNull();
  });

  it("uploads and downloads attachments", async () => {
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "Issue",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    const citizenCookie = cookieFor("citizen-1", "CITIZEN");

    const uploaded = await request(app)
      .post("/api/incidents/i1/attachments")
      .set("Cookie", citizenCookie)
      .attach("file", Buffer.from("fake-image"), {
        filename: "photo.jpg",
        contentType: "image/jpeg",
      });

    expect(uploaded.status).toBe(201);
    const attachmentId = uploaded.body.id as string;

    const downloaded = await request(app)
      .get(`/api/incidents/i1/attachments/${attachmentId}`)
      .set("Cookie", citizenCookie);

    expect(downloaded.status).toBe(200);
    expect(downloaded.headers["content-type"]).toMatch(/image\/jpeg/);
    expect(downloaded.body.toString()).toBe("fake-image");
  });

  it("creates incidents with category and filters list by categoryId", async () => {
    const now = new Date();
    categories.seed({
      id: "cat-1",
      slug: "lighting",
      name: "Alumbrado público",
      createdAt: now,
      updatedAt: now,
    });
    categories.seed({
      id: "cat-2",
      slug: "waste",
      name: "Residuos",
      createdAt: now,
      updatedAt: now,
    });

    const adminCookie = cookieFor("admin-1", "ADMIN");

    await request(app)
      .post("/api/incidents")
      .set("Cookie", adminCookie)
      .send({
        title: "Farola",
        description: "Apagada",
        address: "Plaza 1",
        reporterId: "citizen-1",
        categoryId: "cat-1",
      });

    await request(app)
      .post("/api/incidents")
      .set("Cookie", adminCookie)
      .send({
        title: "Contenedor",
        description: "Lleno",
        address: "Calle 2",
        reporterId: "citizen-1",
        categoryId: "cat-2",
      });

    const filtered = await request(app)
      .get("/api/incidents")
      .query({ categoryId: "cat-1" })
      .set("Cookie", adminCookie);

    expect(filtered.status).toBe(200);
    expect(filtered.body.items).toHaveLength(1);
    expect(filtered.body.items[0].categoryId).toBe("cat-1");
  });

  it("assigns category via LLM when citizen creates without categoryId", async () => {
    const now = new Date();
    categories.seed({
      id: "cat-1",
      slug: "lighting",
      name: "Alumbrado público",
      createdAt: now,
      updatedAt: now,
    });
    llm.setAvailable(true);
    llm.setResponse('{"categoryId":"cat-1","priority":"HIGH"}');

    const created = await request(app)
      .post("/api/incidents")
      .set("Cookie", cookieFor("citizen-1", "CITIZEN"))
      .send({
        title: "Farola rota",
        description: "No enciende",
        address: "Plaza 1",
      });

    expect(created.status).toBe(201);
    expect(created.body.categoryId).toBe("cat-1");
    expect(created.body.categoryName).toBe("Alumbrado público");
    expect(created.body.priority).toBeUndefined();
  });

  it("includes priority for admin and allows patching it", async () => {
    const now = new Date();
    categories.seed({
      id: "cat-1",
      slug: "lighting",
      name: "Alumbrado público",
      createdAt: now,
      updatedAt: now,
    });
    llm.setAvailable(true);
    llm.setResponse('{"categoryId":"cat-1","priority":"LOW"}');

    const created = await request(app)
      .post("/api/incidents")
      .set("Cookie", cookieFor("citizen-1", "CITIZEN"))
      .send({
        title: "Farola rota",
        description: "No enciende",
        address: "Plaza 1",
      });

    expect(created.status).toBe(201);
    expect(created.body.priority).toBeUndefined();

    const asAdmin = await request(app)
      .get(`/api/incidents/${created.body.id}`)
      .set("Cookie", cookieFor("admin-1", "ADMIN"));

    expect(asAdmin.status).toBe(200);
    expect(asAdmin.body.priority).toBe("LOW");

    const patched = await request(app)
      .patch(`/api/incidents/${created.body.id}`)
      .set("Cookie", cookieFor("admin-1", "ADMIN"))
      .send({ priority: "CRITICAL" });

    expect(patched.status).toBe(200);
    expect(patched.body.priority).toBe("CRITICAL");

    const asCitizen = await request(app)
      .get(`/api/incidents/${created.body.id}`)
      .set("Cookie", cookieFor("citizen-1", "CITIZEN"));

    expect(asCitizen.status).toBe(200);
    expect(asCitizen.body.priority).toBeUndefined();
  });

  it("creates without category when LLM is unavailable", async () => {
    const created = await request(app)
      .post("/api/incidents")
      .set("Cookie", cookieFor("citizen-1", "CITIZEN"))
      .send({
        title: "Farola rota",
        description: "No enciende",
        address: "Plaza 1",
      });

    expect(created.status).toBe(201);
    expect(created.body.categoryId).toBeNull();
  });

  it("returns 403 when citizen tries to set category on create", async () => {
    const now = new Date();
    categories.seed({
      id: "cat-1",
      slug: "lighting",
      name: "Alumbrado público",
      createdAt: now,
      updatedAt: now,
    });

    const res = await request(app)
      .post("/api/incidents")
      .set("Cookie", cookieFor("citizen-1", "CITIZEN"))
      .send({
        title: "Farola",
        description: "Apagada",
        address: "Plaza 1",
        categoryId: "cat-1",
      });

    expect(res.status).toBe(403);
  });

  it("returns 400 when filtering by unknown category", async () => {
    const res = await request(app)
      .get("/api/incidents")
      .query({ categoryId: "missing" })
      .set("Cookie", cookieFor("admin-1", "ADMIN"));

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Invalid category");
  });

  it("updates incident category", async () => {
    const now = new Date();
    categories.seed({
      id: "cat-1",
      slug: "lighting",
      name: "Alumbrado público",
      createdAt: now,
      updatedAt: now,
    });
    categories.seed({
      id: "cat-2",
      slug: "waste",
      name: "Residuos",
      createdAt: now,
      updatedAt: now,
    });
    incidents.seed({
      id: "i1",
      title: "Issue",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: "cat-1",
      createdAt: now,
      updatedAt: now,
    });

    const updated = await request(app)
      .patch("/api/incidents/i1")
      .set("Cookie", cookieFor("admin-1", "ADMIN"))
      .send({ categoryId: "cat-2" });

    expect(updated.status).toBe(200);
    expect(updated.body.categoryId).toBe("cat-2");
  });

  it("returns paginated incidents with metadata", async () => {
    const now = new Date();
    for (let i = 1; i <= 12; i += 1) {
      incidents.seed({
        id: `i${i}`,
        title: `Incident ${i}`,
        description: "d",
        address: "a",
        latitude: null,
        longitude: null,
        status: "OPEN",
        priority: "MEDIUM",
        reporterId: "citizen-1",
        assigneeId: null,
        categoryId: null,
        createdAt: new Date(now.getTime() + i * 1000),
        updatedAt: now,
      });
    }

    const page1 = await request(app)
      .get("/api/incidents")
      .query({ page: 1, pageSize: 10 })
      .set("Cookie", cookieFor("tech-1", "TECHNICIAN"));

    expect(page1.status).toBe(200);
    expect(page1.body.total).toBe(12);
    expect(page1.body.page).toBe(1);
    expect(page1.body.pageSize).toBe(10);
    expect(page1.body.items).toHaveLength(10);

    const page2 = await request(app)
      .get("/api/incidents")
      .query({ page: 2, pageSize: 10 })
      .set("Cookie", cookieFor("tech-1", "TECHNICIAN"));

    expect(page2.body.items).toHaveLength(2);
  });

  it("searches incidents by title, description and address", async () => {
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "Farola rota",
      description: "d",
      address: "Plaza 1",
      latitude: null,
      longitude: null,
      status: "OPEN",
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });
    incidents.seed({
      id: "i2",
      title: "Otro",
      description: "contenedor lleno",
      address: "Calle 2",
      latitude: null,
      longitude: null,
      status: "OPEN",
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    const byTitle = await request(app)
      .get("/api/incidents")
      .query({ search: "farola" })
      .set("Cookie", cookieFor("tech-1", "TECHNICIAN"));

    expect(byTitle.status).toBe(200);
    expect(byTitle.body.items).toHaveLength(1);
    expect(byTitle.body.items[0].title).toBe("Farola rota");

    const byDescription = await request(app)
      .get("/api/incidents")
      .query({ search: "contenedor" })
      .set("Cookie", cookieFor("tech-1", "TECHNICIAN"));

    expect(byDescription.body.items).toHaveLength(1);
    expect(byDescription.body.items[0].id).toBe("i2");
  });

  it("sorts incidents by title", async () => {
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "Zebra",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });
    incidents.seed({
      id: "i2",
      title: "Alpha",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    const res = await request(app)
      .get("/api/incidents")
      .query({ sortBy: "title", sortDir: "asc", pageSize: 10 })
      .set("Cookie", cookieFor("tech-1", "TECHNICIAN"));

    expect(res.status).toBe(200);
    expect(res.body.items.map((item: { title: string }) => item.title)).toEqual([
      "Alpha",
      "Zebra",
    ]);
  });

  it("sorts incidents by assignee and filters by assignee id", async () => {
    const now = new Date();
    incidents.registerAssigneeName("tech-1", "Alpha Tech");
    incidents.registerAssigneeName("tech-2", "Bravo Tech");
    incidents.seed({
      id: "i1",
      title: "Unassigned",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });
    incidents.seed({
      id: "i2",
      title: "Bravo",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: "tech-2",
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });
    incidents.seed({
      id: "i3",
      title: "Alpha",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: "tech-1",
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    const sorted = await request(app)
      .get("/api/incidents")
      .query({ sortBy: "assignee", sortDir: "asc", pageSize: 10 })
      .set("Cookie", cookieFor("admin-1", "ADMIN"));

    expect(sorted.status).toBe(200);
    expect(sorted.body.items.map((item: { id: string }) => item.id)).toEqual([
      "i3",
      "i2",
      "i1",
    ]);
    expect(sorted.body.items[0].assigneeName).toBe("Alpha Tech");

    const filtered = await request(app)
      .get("/api/incidents")
      .query({ assigneeId: "tech-1" })
      .set("Cookie", cookieFor("admin-1", "ADMIN"));

    expect(filtered.status).toBe(200);
    expect(filtered.body.items).toHaveLength(1);
    expect(filtered.body.items[0].id).toBe("i3");

    const unassigned = await request(app)
      .get("/api/incidents")
      .query({ assigneeId: "unassigned" })
      .set("Cookie", cookieFor("admin-1", "ADMIN"));

    expect(unassigned.status).toBe(200);
    expect(unassigned.body.items).toHaveLength(1);
    expect(unassigned.body.items[0].id).toBe("i1");
  });

  it("returns 400 for invalid list query params", async () => {
    const adminCookie = cookieFor("admin-1", "ADMIN");

    const invalidPage = await request(app)
      .get("/api/incidents")
      .query({ page: 0 })
      .set("Cookie", adminCookie);
    expect(invalidPage.status).toBe(400);

    const invalidPageSize = await request(app)
      .get("/api/incidents")
      .query({ pageSize: 101 })
      .set("Cookie", adminCookie);
    expect(invalidPageSize.status).toBe(400);

    const invalidSortBy = await request(app)
      .get("/api/incidents")
      .query({ sortBy: "invalid" })
      .set("Cookie", adminCookie);
    expect(invalidSortBy.status).toBe(400);

    const invalidStatus = await request(app)
      .get("/api/incidents")
      .query({ status: "NOPE" })
      .set("Cookie", adminCookie);
    expect(invalidStatus.status).toBe(400);

    const invalidPriority = await request(app)
      .get("/api/incidents")
      .query({ priority: "URGENT" })
      .set("Cookie", adminCookie);
    expect(invalidPriority.status).toBe(400);
  });

  it("filters list by status and priority", async () => {
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "Open low",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      priority: "LOW",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });
    incidents.seed({
      id: "i2",
      title: "Open high",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      priority: "HIGH",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    const filtered = await request(app)
      .get("/api/incidents")
      .query({ status: "OPEN", priority: "HIGH" })
      .set("Cookie", cookieFor("admin-1", "ADMIN"));

    expect(filtered.status).toBe(200);
    expect(filtered.body.items).toHaveLength(1);
    expect(filtered.body.items[0].id).toBe("i2");
  });

  describe("POST /api/incidents/classify", () => {
    it("returns 401 without auth", async () => {
      const res = await request(app)
        .post("/api/incidents/classify")
        .send({ incidentIds: ["i1"] });
      expect(res.status).toBe(401);
    });

    it("returns 403 for non-admin", async () => {
      const res = await request(app)
        .post("/api/incidents/classify")
        .set("Cookie", cookieFor("citizen-1", "CITIZEN"))
        .send({ incidentIds: ["i1"] });
      expect(res.status).toBe(403);
    });

    it("returns 400 for invalid body", async () => {
      const adminCookie = cookieFor("admin-1", "ADMIN");

      const empty = await request(app)
        .post("/api/incidents/classify")
        .set("Cookie", adminCookie)
        .send({});
      expect(empty.status).toBe(400);

      const notArray = await request(app)
        .post("/api/incidents/classify")
        .set("Cookie", adminCookie)
        .send({ incidentIds: "i1" });
      expect(notArray.status).toBe(400);

      const emptyArray = await request(app)
        .post("/api/incidents/classify")
        .set("Cookie", adminCookie)
        .send({ incidentIds: [] });
      expect(emptyArray.status).toBe(400);

      const both = await request(app)
        .post("/api/incidents/classify")
        .set("Cookie", adminCookie)
        .send({ incidentIds: ["i1"], allUnclassified: true });
      expect(both.status).toBe(400);
    });

    it("returns 503 when LLM is unavailable", async () => {
      llm.setAvailable(false);

      const res = await request(app)
        .post("/api/incidents/classify")
        .set("Cookie", cookieFor("admin-1", "ADMIN"))
        .send({ incidentIds: ["i1"] });

      expect(res.status).toBe(503);
    });

    it("classifies incidents with fake LLM", async () => {
      const now = new Date();
      categories.seed({
        id: "cat-1",
        slug: "lighting",
        name: "Alumbrado público",
        createdAt: now,
        updatedAt: now,
      });
      llm.setAvailable(true);
      llm.setResponse('{"categoryId":"cat-1","priority":"HIGH"}');

      const created = await request(app)
        .post("/api/incidents")
        .set("Cookie", cookieFor("citizen-1", "CITIZEN"))
        .send({
          title: "Farola rota",
          description: "No enciende",
          address: "Plaza 1",
        });

      const res = await request(app)
        .post("/api/incidents/classify")
        .set("Cookie", cookieFor("admin-1", "ADMIN"))
        .send({ incidentIds: [created.body.id] });

      expect(res.status).toBe(200);
      expect(res.body.classified).toBe(1);
      expect(res.body.failed).toBe(0);
      expect(res.body.results[0].categoryId).toBe("cat-1");
    });

    it("classifies all unclassified with allUnclassified", async () => {
      const now = new Date();
      categories.seed({
        id: "cat-1",
        slug: "lighting",
        name: "Alumbrado público",
        createdAt: now,
        updatedAt: now,
      });
      llm.setAvailable(true);
      llm.setResponse('{"categoryId":"cat-1","priority":"HIGH"}');
      incidents.seed({
        id: "unclassified-1",
        title: "Farola",
        description: "Rota",
        address: "Plaza 1",
        latitude: null,
        longitude: null,
        status: "OPEN",
        priority: "MEDIUM",
        reporterId: "citizen-1",
        assigneeId: null,
        categoryId: null,
        createdAt: now,
        updatedAt: now,
      });
      incidents.seed({
        id: "classified-1",
        title: "Ya hecha",
        description: "d",
        address: "a",
        latitude: null,
        longitude: null,
        status: "OPEN",
        priority: "LOW",
        reporterId: "citizen-1",
        assigneeId: null,
        categoryId: "cat-1",
        createdAt: now,
        updatedAt: now,
      });

      const res = await request(app)
        .post("/api/incidents/classify")
        .set("Cookie", cookieFor("admin-1", "ADMIN"))
        .send({ allUnclassified: true });

      expect(res.status).toBe(200);
      expect(res.body.classified).toBe(1);
      expect(res.body.results).toHaveLength(1);
      expect(res.body.results[0].id).toBe("unclassified-1");
    });
  });

  it("returns 400 when closing a clustered incident without closeCluster", async () => {
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "Basura",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "RESOLVED",
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: "tech-1",
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });
    clusters.seedIncident({
      id: "i1",
      title: "Basura",
      address: "a",
      status: "RESOLVED",
      createdAt: now,
    });
    clusters.seedCluster(
      {
        id: "c1",
        summary: "Grupo",
        createdAt: now,
        updatedAt: now,
      },
      ["i1"],
    );

    const res = await request(app)
      .patch("/api/incidents/i1")
      .set("Cookie", cookieFor("admin-1", "ADMIN"))
      .send({ status: "CLOSED" });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/closeCluster/i);
  });

  it("closes the whole cluster when closeCluster is true", async () => {
    const now = new Date();
    for (const [id, title] of [
      ["i1", "Uno"],
      ["i2", "Dos"],
    ] as const) {
      incidents.seed({
        id,
        title,
        description: "d",
        address: "a",
        latitude: null,
        longitude: null,
        status: "RESOLVED",
        priority: "MEDIUM",
        reporterId: "citizen-1",
        assigneeId: "tech-1",
        categoryId: null,
        createdAt: now,
        updatedAt: now,
      });
      clusters.seedIncident({
        id,
        title,
        address: "a",
        status: "RESOLVED",
        createdAt: now,
      });
    }
    clusters.seedCluster(
      {
        id: "c1",
        summary: "Grupo",
        createdAt: now,
        updatedAt: now,
      },
      ["i1", "i2"],
    );

    const res = await request(app)
      .patch("/api/incidents/i1")
      .set("Cookie", cookieFor("admin-1", "ADMIN"))
      .send({ status: "CLOSED", closeCluster: true });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("CLOSED");
    expect((await incidents.findById("i2"))?.status).toBe("CLOSED");
    expect(await clusters.findByIdWithMembers("c1")).toBeNull();
  });

  describe("comments", () => {
    beforeEach(() => {
      const now = new Date();
      incidents.seed({
        id: "i1",
        title: "Farola",
        description: "d",
        address: "a",
        latitude: null,
        longitude: null,
        status: "IN_PROGRESS",
        priority: "MEDIUM",
        reporterId: "citizen-1",
        assigneeId: "tech-1",
        categoryId: null,
        createdAt: now,
        updatedAt: now,
      });
    });

    it("lets staff add and list comments", async () => {
      const created = await request(app)
        .post("/api/incidents/i1/comments")
        .set("Cookie", cookieFor("tech-1", "TECHNICIAN"))
        .send({ body: "Revisado" });

      expect(created.status).toBe(201);
      expect(created.body).toMatchObject({
        body: "Revisado",
        kind: "GENERAL",
        authorId: "tech-1",
      });

      const listed = await request(app)
        .get("/api/incidents/i1/comments")
        .set("Cookie", cookieFor("admin-1", "ADMIN"));

      expect(listed.status).toBe(200);
      expect(listed.body).toHaveLength(1);
      expect(listed.body[0].body).toBe("Revisado");
    });

    it("forbids citizens from comments", async () => {
      const listed = await request(app)
        .get("/api/incidents/i1/comments")
        .set("Cookie", cookieFor("citizen-1", "CITIZEN"));
      expect(listed.status).toBe(403);

      const created = await request(app)
        .post("/api/incidents/i1/comments")
        .set("Cookie", cookieFor("citizen-1", "CITIZEN"))
        .send({ body: "No" });
      expect(created.status).toBe(403);
    });

    it("rejects adding comments on closed incidents", async () => {
      const now = new Date();
      incidents.seed({
        id: "i-closed",
        title: "Cerrada",
        description: "d",
        address: "a",
        latitude: null,
        longitude: null,
        status: "CLOSED",
        priority: "MEDIUM",
        reporterId: "citizen-1",
        assigneeId: "tech-1",
        categoryId: null,
        createdAt: now,
        updatedAt: now,
      });

      const created = await request(app)
        .post("/api/incidents/i-closed/comments")
        .set("Cookie", cookieFor("admin-1", "ADMIN"))
        .send({ body: "No" });

      expect(created.status).toBe(400);
      expect(created.body.error).toMatch(/closed/i);
    });
  });

  describe("return incident", () => {
    beforeEach(() => {
      const now = new Date();
      incidents.seed({
        id: "i1",
        title: "Farola",
        description: "d",
        address: "a",
        latitude: null,
        longitude: null,
        status: "RESOLVED",
        priority: "MEDIUM",
        reporterId: "citizen-1",
        assigneeId: "tech-1",
        categoryId: null,
        createdAt: now,
        updatedAt: now,
      });
    });

    it("returns 400 when returning without returnComment", async () => {
      const res = await request(app)
        .patch("/api/incidents/i1")
        .set("Cookie", cookieFor("admin-1", "ADMIN"))
        .send({ status: "IN_PROGRESS" });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/returnComment/i);
    });

    it("returns incident with returnComment and notifies assignee", async () => {
      const res = await request(app)
        .patch("/api/incidents/i1")
        .set("Cookie", cookieFor("admin-1", "ADMIN"))
        .send({
          status: "IN_PROGRESS",
          returnComment: "No está resuelta",
        });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe("IN_PROGRESS");

      const history = await request(app)
        .get("/api/incidents/i1/comments")
        .set("Cookie", cookieFor("tech-1", "TECHNICIAN"));
      expect(history.status).toBe(200);
      expect(history.body).toHaveLength(1);
      expect(history.body[0]).toMatchObject({
        kind: "RETURN",
        body: "No está resuelta",
      });

      const notifs = await notifications.listByUser("tech-1");
      expect(notifs).toHaveLength(1);
      expect(notifs[0]?.type).toBe("INCIDENT_RETURNED");
    });
  });
});
