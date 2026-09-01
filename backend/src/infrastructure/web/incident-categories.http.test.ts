import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { JwtTokenService } from "../auth/JwtTokenService.js";
import { FakePasswordHasher } from "../../test/FakePasswordHasher.js";
import { InMemoryIncidentCategoryRepository } from "../../test/InMemoryIncidentCategoryRepository.js";
import { InMemoryUserRepository } from "../../test/InMemoryUserRepository.js";

const JWT_SECRET = "test-secret-for-categories";

describe("incident categories HTTP", () => {
  let users: InMemoryUserRepository;
  let categories: InMemoryIncidentCategoryRepository;
  let tokens: JwtTokenService;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    users = new InMemoryUserRepository();
    categories = new InMemoryIncidentCategoryRepository();
    tokens = new JwtTokenService(JWT_SECRET);

    users.seed({
      id: "citizen-1",
      email: "ciudadano@mailbox.local",
      name: "Ciudadano",
      role: "CITIZEN",
      passwordHash: "hashed:ciudadano123",
    });

    const now = new Date();
    categories.seed({
      id: "cat-1",
      slug: "lighting",
      name: "Alumbrado público",
      createdAt: now,
      updatedAt: now,
    });

    app = createApp({
      userRepository: users,
      incidentCategoryRepository: categories,
      tokenService: tokens,
      passwordHasher: new FakePasswordHasher(),
    });
  });

  function cookieFor(userId: string, role: "ADMIN" | "CITIZEN" | "TECHNICIAN") {
    const token = tokens.sign({ sub: userId, role });
    return [`mailbox_token=${token}`];
  }

  it("returns 401 without auth cookie", async () => {
    const res = await request(app).get("/api/categories");
    expect(res.status).toBe(401);
  });

  it("lists categories for authenticated users", async () => {
    const res = await request(app)
      .get("/api/categories")
      .set("Cookie", cookieFor("citizen-1", "CITIZEN"));

    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      { id: "cat-1", slug: "lighting", name: "Alumbrado público" },
    ]);
  });
});
