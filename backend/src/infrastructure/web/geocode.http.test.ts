import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { ServiceUnavailableError } from "../../domain/errors.js";
import { FakeGeocodingService } from "../../test/FakeGeocodingService.js";
import { FakePasswordHasher } from "../../test/FakePasswordHasher.js";
import { InMemoryUserRepository } from "../../test/InMemoryUserRepository.js";
import { JwtTokenService } from "../auth/JwtTokenService.js";
import { createApp } from "./app.js";

const JWT_SECRET = "test-secret-for-geocode";

describe("geocode HTTP", () => {
  let users: InMemoryUserRepository;
  let tokens: JwtTokenService;
  let geocoding: FakeGeocodingService;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    users = new InMemoryUserRepository();
    tokens = new JwtTokenService(JWT_SECRET);
    geocoding = new FakeGeocodingService();

    users.seed({
      id: "citizen-1",
      email: "ciudadano@mailbox.local",
      name: "Ciudadano",
      role: "CITIZEN",
      passwordHash: "hashed:ciudadano123",
    });

    app = createApp({
      userRepository: users,
      tokenService: tokens,
      passwordHasher: new FakePasswordHasher(),
      geocodingService: geocoding,
    });
  });

  function cookieFor(userId: string, role: "ADMIN" | "CITIZEN" | "TECHNICIAN") {
    const token = tokens.sign({ sub: userId, role });
    return [`mailbox_token=${token}`];
  }

  it("returns 401 without auth cookie on reverse", async () => {
    const res = await request(app).get("/api/geocode/reverse?lat=42.687&lng=-2.945");
    expect(res.status).toBe(401);
  });

  it("returns 401 without auth cookie on search", async () => {
    const res = await request(app).get("/api/geocode/search?q=calle");
    expect(res.status).toBe(401);
  });

  it("reverse returns geocoded address for authenticated users", async () => {
    geocoding.reverseResult = {
      label: "Calle Mayor 12, Miranda de Ebro",
      latitude: 42.687,
      longitude: -2.945,
    };

    const res = await request(app)
      .get("/api/geocode/reverse")
      .query({ lat: "42.687", lng: "-2.945" })
      .set("Cookie", cookieFor("citizen-1", "CITIZEN"));

    expect(res.status).toBe(200);
    expect(res.body).toEqual(geocoding.reverseResult);
    expect(geocoding.lastReverse).toEqual({
      latitude: 42.687,
      longitude: -2.945,
    });
  });

  it("reverse returns null when no address is found", async () => {
    geocoding.reverseResult = null;

    const res = await request(app)
      .get("/api/geocode/reverse")
      .query({ lat: "42.687", lng: "-2.945" })
      .set("Cookie", cookieFor("citizen-1", "CITIZEN"));

    expect(res.status).toBe(200);
    expect(res.body).toBeNull();
  });

  it("reverse returns 400 for invalid coordinates", async () => {
    const res = await request(app)
      .get("/api/geocode/reverse")
      .query({ lat: "nope", lng: "-2.945" })
      .set("Cookie", cookieFor("citizen-1", "CITIZEN"));

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "lat must be a valid number" });
  });

  it("search returns suggestions for authenticated users", async () => {
    geocoding.searchResults = [
      {
        label: "Calle Mayor 1, Miranda de Ebro",
        latitude: 42.687,
        longitude: -2.945,
      },
    ];

    const res = await request(app)
      .get("/api/geocode/search")
      .query({ q: "calle mayor" })
      .set("Cookie", cookieFor("citizen-1", "CITIZEN"));

    expect(res.status).toBe(200);
    expect(res.body).toEqual(geocoding.searchResults);
    expect(geocoding.lastSearch).toEqual({
      query: "calle mayor",
      limit: 8,
    });
  });

  it("search returns 400 when query is too short", async () => {
    const res = await request(app)
      .get("/api/geocode/search")
      .query({ q: "calle" })
      .set("Cookie", cookieFor("citizen-1", "CITIZEN"));

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: "q must be at least 6 characters",
    });
  });

  it("returns 503 when geocoding is unavailable", async () => {
    geocoding.searchError = new ServiceUnavailableError(
      "Geocoding service is unavailable",
    );

    const res = await request(app)
      .get("/api/geocode/search")
      .query({ q: "plazas" })
      .set("Cookie", cookieFor("citizen-1", "CITIZEN"));

    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      error: "Geocoding service is unavailable",
    });
  });
});
