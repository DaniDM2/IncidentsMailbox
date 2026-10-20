import { describe, expect, it } from "vitest";
import { ForbiddenError, NotFoundError, ValidationError } from "../errors.js";
import { IncidentCommentService } from "./IncidentCommentService.js";
import { InMemoryIncidentCommentRepository } from "../../test/InMemoryIncidentCommentRepository.js";
import { InMemoryIncidentRepository } from "../../test/InMemoryIncidentRepository.js";
import { InMemoryUserRepository } from "../../test/InMemoryUserRepository.js";
import { seedDemoUsers } from "../../test/users.js";

function setup() {
  const users = new InMemoryUserRepository();
  const incidents = new InMemoryIncidentRepository();
  const comments = new InMemoryIncidentCommentRepository();
  const service = new IncidentCommentService(comments, incidents, users);
  seedDemoUsers(users, ["citizen", "technician", "admin", "techLead"]);

  const now = new Date();
  incidents.seed({
    id: "i1",
    title: "Bache",
    description: "Grande",
    address: "Calle 1",
    latitude: null,
    longitude: null,
    status: "IN_PROGRESS",
    priority: "MEDIUM",
    categoryId: null,
    reporterId: "citizen-1",
    assigneeId: "tech-1",
    createdAt: now,
    updatedAt: now,
  });

  return { service, comments, incidents, users };
}

describe("IncidentCommentService", () => {
  it("allows technician to add and list comments", async () => {
    const { service } = setup();

    const created = await service.add(
      { userId: "tech-1", role: "TECHNICIAN" },
      "i1",
      "  Revisado in situ  ",
    );

    expect(created).toMatchObject({
      incidentId: "i1",
      authorId: "tech-1",
      body: "Revisado in situ",
      kind: "GENERAL",
    });
    expect(created.authorName).toBeTruthy();
    expect(created.createdAt).toBeTruthy();

    const listed = await service.list(
      { userId: "admin-1", role: "ADMIN" },
      "i1",
    );
    expect(listed).toHaveLength(1);
    expect(listed[0]?.body).toBe("Revisado in situ");
  });

  it("allows tech lead and admin to add comments", async () => {
    const { service } = setup();

    await service.add(
      { userId: "tech-lead-1", role: "TECH_LEAD" },
      "i1",
      "Motivo jefe",
    );
    await service.add(
      { userId: "admin-1", role: "ADMIN" },
      "i1",
      "Nota admin",
    );

    const listed = await service.list(
      { userId: "tech-1", role: "TECHNICIAN" },
      "i1",
    );
    expect(listed.map((c) => c.body)).toEqual(["Motivo jefe", "Nota admin"]);
  });

  it("rejects citizens from listing or adding comments", async () => {
    const { service } = setup();

    await expect(
      service.list({ userId: "citizen-1", role: "CITIZEN" }, "i1"),
    ).rejects.toBeInstanceOf(ForbiddenError);

    await expect(
      service.add(
        { userId: "citizen-1", role: "CITIZEN" },
        "i1",
        "No debería",
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("rejects adding comments on closed incidents", async () => {
    const { service, incidents } = setup();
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
      categoryId: null,
      reporterId: "citizen-1",
      assigneeId: "tech-1",
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      service.add(
        { userId: "tech-1", role: "TECHNICIAN" },
        "i-closed",
        "No debería",
      ),
    ).rejects.toBeInstanceOf(ValidationError);

    const listed = await service.list(
      { userId: "admin-1", role: "ADMIN" },
      "i-closed",
    );
    expect(listed).toHaveLength(0);
  });

  it("rejects empty comment body", async () => {
    const { service } = setup();

    await expect(
      service.add({ userId: "tech-1", role: "TECHNICIAN" }, "i1", "   "),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects comment body longer than 1000 characters", async () => {
    const { service } = setup();

    await expect(
      service.add(
        { userId: "tech-1", role: "TECHNICIAN" },
        "i1",
        "x".repeat(1001),
      ),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("returns not found for unknown incident", async () => {
    const { service } = setup();

    await expect(
      service.list({ userId: "tech-1", role: "TECHNICIAN" }, "missing"),
    ).rejects.toBeInstanceOf(NotFoundError);

    await expect(
      service.add(
        { userId: "tech-1", role: "TECHNICIAN" },
        "missing",
        "Hola",
      ),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("is append-only: list returns chronological history", async () => {
    const { service, comments } = setup();

    await service.add(
      { userId: "tech-1", role: "TECHNICIAN" },
      "i1",
      "Primero",
    );
    await comments.create({
      incidentId: "i1",
      authorId: "admin-1",
      body: "Devolución",
      kind: "RETURN",
    });

    const listed = await service.list(
      { userId: "tech-1", role: "TECHNICIAN" },
      "i1",
    );
    expect(listed.map((c) => ({ body: c.body, kind: c.kind }))).toEqual([
      { body: "Primero", kind: "GENERAL" },
      { body: "Devolución", kind: "RETURN" },
    ]);
  });
});
