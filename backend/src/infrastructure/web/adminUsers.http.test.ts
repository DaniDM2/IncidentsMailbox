import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { JwtTokenService } from "../auth/JwtTokenService.js";
import type { Role } from "../../domain/entities/User.js";
import { FakePasswordHasher } from "../../test/FakePasswordHasher.js";
import { InMemoryUserRepository } from "../../test/InMemoryUserRepository.js";
import { demoUsers, seedDemoUsers } from "../../test/users.js";

const JWT_SECRET = "test-secret-for-admin-users";

describe("admin users HTTP", () => {
  let users: InMemoryUserRepository;
  let tokens: JwtTokenService;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    users = new InMemoryUserRepository();
    tokens = new JwtTokenService(JWT_SECRET);
    const passwords = new FakePasswordHasher();

    seedDemoUsers(users, ["admin", "citizen", "techLead"]);

    app = createApp({
      userRepository: users,
      tokenService: tokens,
      passwordHasher: passwords,
    });
  });

  function cookieFor(userId: string, role: Role) {
    const token = tokens.sign({ sub: userId, role });
    return [`mailbox_token=${token}`];
  }

  it("returns 401 without auth cookie", async () => {
    const res = await request(app).get("/api/admin/users");
    expect(res.status).toBe(401);
  });

  it("returns 403 for non-admin", async () => {
    const res = await request(app)
      .get("/api/admin/users")
      .set("Cookie", cookieFor(demoUsers.citizen.id, "CITIZEN"));
    expect(res.status).toBe(403);
  });

  it("returns 403 for tech lead", async () => {
    const res = await request(app)
      .get("/api/admin/users")
      .set("Cookie", cookieFor(demoUsers.techLead.id, "TECH_LEAD"));
    expect(res.status).toBe(403);
  });

  it("lists users for admin", async () => {
    const res = await request(app)
      .get("/api/admin/users")
      .set("Cookie", cookieFor(demoUsers.admin.id, "ADMIN"));

    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: demoUsers.admin.id,
          email: demoUsers.admin.email,
          role: "ADMIN",
        }),
        expect.objectContaining({
          id: demoUsers.citizen.id,
          email: demoUsers.citizen.email,
          role: "CITIZEN",
        }),
      ]),
    );
    expect(res.body[0]).not.toHaveProperty("passwordHash");
  });

  it("creates, updates and deletes a user", async () => {
    const adminCookie = cookieFor(demoUsers.admin.id, "ADMIN");

    const created = await request(app)
      .post("/api/admin/users")
      .set("Cookie", adminCookie)
      .send({
        email: "nuevo@nuevo.com",
        name: "Nuevo",
        password: "nuevo123",
        role: "TECHNICIAN",
      });

    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      email: "nuevo@nuevo.com",
      name: "Nuevo",
      role: "TECHNICIAN",
    });
    const id = created.body.id as string;

    const updated = await request(app)
      .patch(`/api/admin/users/${id}`)
      .set("Cookie", adminCookie)
      .send({ name: "Nuevo Editado", role: "CITIZEN" });

    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({
      id,
      name: "Nuevo Editado",
      role: "CITIZEN",
    });

    const removed = await request(app)
      .delete(`/api/admin/users/${id}`)
      .set("Cookie", adminCookie);

    expect(removed.status).toBe(204);
    expect(await users.findById(id)).toBeNull();
  });

  it("creates a tech lead user", async () => {
    const res = await request(app)
      .post("/api/admin/users")
      .set("Cookie", cookieFor(demoUsers.admin.id, "ADMIN"))
      .send({
        email: "otro-jefe@jefe.com",
        name: "Otro Jefe",
        password: "jefe123",
        role: "TECH_LEAD",
      });

    expect(res.status).toBe(201);
    expect(res.body.role).toBe("TECH_LEAD");
  });

  it("rejects deleting own account", async () => {
    const res = await request(app)
      .delete(`/api/admin/users/${demoUsers.admin.id}`)
      .set("Cookie", cookieFor(demoUsers.admin.id, "ADMIN"));

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/own account/i);
  });
});
