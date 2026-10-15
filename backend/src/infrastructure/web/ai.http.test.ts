import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { JwtTokenService } from "../auth/JwtTokenService.js";
import type { Role } from "../../domain/entities/User.js";
import { NoOpLlmService } from "../llm/NoOpLlmService.js";
import { FakeLlmService } from "../../test/FakeLlmService.js";
import { FakePasswordHasher } from "../../test/FakePasswordHasher.js";
import { InMemoryUserRepository } from "../../test/InMemoryUserRepository.js";
import { demoUsers, seedDemoUsers } from "../../test/users.js";

const JWT_SECRET = "test-secret-for-ai";

describe("ai HTTP", () => {
  let users: InMemoryUserRepository;
  let tokens: JwtTokenService;
  let llmService: FakeLlmService;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    users = new InMemoryUserRepository();
    tokens = new JwtTokenService(JWT_SECRET);
    llmService = new FakeLlmService("pong");

    seedDemoUsers(users, ["admin", "citizen", "techLead"]);

    app = createApp({
      userRepository: users,
      tokenService: tokens,
      passwordHasher: new FakePasswordHasher(),
      llmService,
    });
  });

  function cookieFor(userId: string, role: Role) {
    const token = tokens.sign({ sub: userId, role });
    return [`mailbox_token=${token}`];
  }

  it("returns 401 without auth cookie", async () => {
    const res = await request(app).get("/api/ai/ping");
    expect(res.status).toBe(401);
  });

  it("returns 403 for non-elevated users", async () => {
    const res = await request(app)
      .get("/api/ai/ping")
      .set("Cookie", cookieFor(demoUsers.citizen.id, "CITIZEN"));

    expect(res.status).toBe(403);
  });

  it("returns 200 with LLM response for admin", async () => {
    const res = await request(app)
      .get("/api/ai/ping")
      .set("Cookie", cookieFor(demoUsers.admin.id, "ADMIN"));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "ok",
      model: "openai/gpt-oss-20b",
      response: "pong",
    });
  });

  it("returns 200 with LLM response for tech lead", async () => {
    const res = await request(app)
      .get("/api/ai/ping")
      .set("Cookie", cookieFor(demoUsers.techLead.id, "TECH_LEAD"));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "ok",
      model: "openai/gpt-oss-20b",
      response: "pong",
    });
  });

  it("returns 503 when LLM is not configured", async () => {
    app = createApp({
      userRepository: users,
      tokenService: tokens,
      passwordHasher: new FakePasswordHasher(),
      llmService: new NoOpLlmService(),
    });

    const res = await request(app)
      .get("/api/ai/ping")
      .set("Cookie", cookieFor(demoUsers.admin.id, "ADMIN"));

    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      status: "unavailable",
      message: "LLM is not configured",
    });
  });
});
