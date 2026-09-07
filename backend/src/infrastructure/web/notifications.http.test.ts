import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { JwtTokenService } from "../auth/JwtTokenService.js";
import { FakeFileStorage } from "../../test/FakeFileStorage.js";
import { FakePasswordHasher } from "../../test/FakePasswordHasher.js";
import { InMemoryIncidentAttachmentRepository } from "../../test/InMemoryIncidentAttachmentRepository.js";
import { InMemoryIncidentRepository } from "../../test/InMemoryIncidentRepository.js";
import { InMemoryNotificationRepository } from "../../test/InMemoryNotificationRepository.js";
import { InMemoryUserRepository } from "../../test/InMemoryUserRepository.js";

const JWT_SECRET = "test-secret-for-notifications";

describe("notifications HTTP", () => {
  let users: InMemoryUserRepository;
  let incidents: InMemoryIncidentRepository;
  let attachments: InMemoryIncidentAttachmentRepository;
  let notifications: InMemoryNotificationRepository;
  let files: FakeFileStorage;
  let tokens: JwtTokenService;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    users = new InMemoryUserRepository();
    incidents = new InMemoryIncidentRepository();
    attachments = new InMemoryIncidentAttachmentRepository();
    notifications = new InMemoryNotificationRepository();
    files = new FakeFileStorage();
    tokens = new JwtTokenService(JWT_SECRET);

    users.seed({
      id: "citizen-1",
      email: "ciudadano@mailbox.local",
      name: "Ciudadano",
      role: "CITIZEN",
      passwordHash: "hashed:ciudadano123",
    });
    users.seed({
      id: "tech-1",
      email: "tecnico@mailbox.local",
      name: "Técnico",
      role: "TECHNICIAN",
      passwordHash: "hashed:tecnico123",
    });
    users.seed({
      id: "tech-2",
      email: "tecnico2@mailbox.local",
      name: "Técnico 2",
      role: "TECHNICIAN",
      passwordHash: "hashed:tecnico2123",
    });
    users.seed({
      id: "admin-1",
      email: "admin@mailbox.local",
      name: "Admin",
      role: "ADMIN",
      passwordHash: "hashed:admin123",
    });

    app = createApp({
      userRepository: users,
      incidentRepository: incidents,
      incidentAttachmentRepository: attachments,
      notificationRepository: notifications,
      fileStorage: files,
      tokenService: tokens,
      passwordHasher: new FakePasswordHasher(),
    });
  });

  function cookieFor(userId: string, role: "ADMIN" | "CITIZEN" | "TECHNICIAN") {
    const token = tokens.sign({ sub: userId, role });
    return [`mailbox_token=${token}`];
  }

  it("returns 401 without auth cookie", async () => {
    const res = await request(app).get("/api/notifications");
    expect(res.status).toBe(401);
  });

  it("lists only the authenticated user notifications", async () => {
    await notifications.create({
      userId: "tech-1",
      type: "INCIDENT_ASSIGNED",
      incidentId: "i1",
      message: "Uno",
    });
    await notifications.create({
      userId: "tech-2",
      type: "INCIDENT_ASSIGNED",
      incidentId: "i2",
      message: "Dos",
    });

    const res = await request(app)
      .get("/api/notifications")
      .set("Cookie", cookieFor("tech-1", "TECHNICIAN"));

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].message).toBe("Uno");
  });

  it("marks a notification as read", async () => {
    const created = await notifications.create({
      userId: "tech-1",
      type: "INCIDENT_ASSIGNED",
      incidentId: "i1",
      message: "Uno",
    });

    const res = await request(app)
      .patch(`/api/notifications/${created.id}/read`)
      .set("Cookie", cookieFor("tech-1", "TECHNICIAN"));

    expect(res.status).toBe(200);
    expect(res.body.readAt).not.toBeNull();
  });

  it("creates a notification when admin assigns a technician", async () => {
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

    const res = await request(app)
      .patch("/api/incidents/i1")
      .set("Cookie", cookieFor("admin-1", "ADMIN"))
      .send({ assigneeId: "tech-1" });

    expect(res.status).toBe(200);

    const list = await request(app)
      .get("/api/notifications")
      .set("Cookie", cookieFor("tech-1", "TECHNICIAN"));

    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].incidentId).toBe("i1");
  });

  it("removes assignment notification when assignee is cleared", async () => {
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
    const techCookie = cookieFor("tech-1", "TECHNICIAN");

    await request(app)
      .patch("/api/incidents/i1")
      .set("Cookie", adminCookie)
      .send({ assigneeId: "tech-1" });

    const assigned = await request(app)
      .get("/api/notifications")
      .set("Cookie", techCookie);
    expect(assigned.body).toHaveLength(1);

    await request(app)
      .patch("/api/incidents/i1")
      .set("Cookie", adminCookie)
      .send({ assigneeId: null });

    const cleared = await request(app)
      .get("/api/notifications")
      .set("Cookie", techCookie);
    expect(cleared.body).toHaveLength(0);
  });

  it("forbids citizens from listing assignees", async () => {
    const res = await request(app)
      .get("/api/incidents/assignees")
      .set("Cookie", cookieFor("citizen-1", "CITIZEN"));

    expect(res.status).toBe(403);
  });

  it("lets technicians list assignees", async () => {
    const res = await request(app)
      .get("/api/incidents/assignees")
      .set("Cookie", cookieFor("tech-1", "TECHNICIAN"));

    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      expect.objectContaining({ id: "tech-1", role: "TECHNICIAN" }),
    ]);
  });
});
