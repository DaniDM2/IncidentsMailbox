import { describe, expect, it } from "vitest";
import { ForbiddenError, NotFoundError, ValidationError } from "../errors.js";
import { IncidentService } from "./IncidentService.js";
import { FakeFileStorage } from "../../test/FakeFileStorage.js";
import { InMemoryIncidentAttachmentRepository } from "../../test/InMemoryIncidentAttachmentRepository.js";
import { InMemoryIncidentRepository } from "../../test/InMemoryIncidentRepository.js";
import { InMemoryNotificationRepository } from "../../test/InMemoryNotificationRepository.js";
import { InMemoryUserRepository } from "../../test/InMemoryUserRepository.js";

function setup() {
  const users = new InMemoryUserRepository();
  const incidents = new InMemoryIncidentRepository();
  const attachments = new InMemoryIncidentAttachmentRepository();
  const notifications = new InMemoryNotificationRepository();
  const files = new FakeFileStorage();
  const service = new IncidentService(
    incidents,
    attachments,
    users,
    files,
    notifications,
  );

  users.seed({
    id: "citizen-1",
    email: "ciudadano@mailbox.local",
    name: "Ciudadano",
    role: "CITIZEN",
    passwordHash: "hash",
  });
  users.seed({
    id: "tech-1",
    email: "tecnico@mailbox.local",
    name: "Técnico",
    role: "TECHNICIAN",
    passwordHash: "hash",
  });
  users.seed({
    id: "admin-1",
    email: "admin@mailbox.local",
    name: "Admin",
    role: "ADMIN",
    passwordHash: "hash",
  });

  return { service, incidents, users, attachments, files, notifications };
}

describe("IncidentService", () => {
  it("creates an incident for a citizen as reporter", async () => {
    const { service } = setup();

    const created = await service.create(
      { userId: "citizen-1", role: "CITIZEN" },
      {
        title: " Bache ",
        description: " Hay un bache grande ",
        address: " Calle Uno 1 ",
      },
    );

    expect(created).toMatchObject({
      title: "Bache",
      description: "Hay un bache grande",
      address: "Calle Uno 1",
      status: "OPEN",
      reporterId: "citizen-1",
      assigneeId: null,
    });
  });

  it("rejects technician creating incidents", async () => {
    const { service } = setup();

    await expect(
      service.create(
        { userId: "tech-1", role: "TECHNICIAN" },
        {
          title: "X",
          description: "Y",
          address: "Z",
        },
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("lists only own incidents for citizens", async () => {
    const { service, incidents } = setup();
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "Mine",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      reporterId: "citizen-1",
      assigneeId: null,
      createdAt: now,
      updatedAt: now,
    });
    incidents.seed({
      id: "i2",
      title: "Other",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      reporterId: "admin-1",
      assigneeId: null,
      createdAt: now,
      updatedAt: now,
    });

    const list = await service.list({ userId: "citizen-1", role: "CITIZEN" });
    expect(list).toHaveLength(1);
    expect(list[0]?.id).toBe("i1");
  });

  it("lists all incidents for technicians", async () => {
    const { service, incidents } = setup();
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "One",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      reporterId: "citizen-1",
      assigneeId: null,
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
      reporterId: "admin-1",
      assigneeId: null,
      createdAt: now,
      updatedAt: now,
    });

    const list = await service.list({ userId: "tech-1", role: "TECHNICIAN" });
    expect(list).toHaveLength(2);
  });

  it("forbids citizens from viewing foreign incidents", async () => {
    const { service, incidents } = setup();
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "Other",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      reporterId: "admin-1",
      assigneeId: null,
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      service.getById({ userId: "citizen-1", role: "CITIZEN" }, "i1"),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("updates status and assignee for technician", async () => {
    const { service, incidents } = setup();
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "Issue",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      reporterId: "citizen-1",
      assigneeId: null,
      createdAt: now,
      updatedAt: now,
    });

    const updated = await service.update(
      { userId: "tech-1", role: "TECHNICIAN" },
      "i1",
      { status: "IN_PROGRESS", assigneeId: "tech-1" },
    );

    expect(updated.status).toBe("IN_PROGRESS");
    expect(updated.assigneeId).toBe("tech-1");
  });

  it("prevents technician from reopening closed incidents", async () => {
    const { service, incidents } = setup();
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "Issue",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "CLOSED",
      reporterId: "citizen-1",
      assigneeId: null,
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      service.update(
        { userId: "tech-1", role: "TECHNICIAN" },
        "i1",
        { status: "OPEN" },
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("uploads and reads attachments for citizen on own incident", async () => {
    const { service, incidents } = setup();
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "Issue",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      reporterId: "citizen-1",
      assigneeId: null,
      createdAt: now,
      updatedAt: now,
    });

    const attachment = await service.addAttachment(
      { userId: "citizen-1", role: "CITIZEN" },
      "i1",
      {
        fileName: "photo.jpg",
        mimeType: "image/jpeg",
        sizeBytes: 4,
        content: Buffer.from("fake"),
      },
    );

    const content = await service.getAttachmentContent(
      { userId: "citizen-1", role: "CITIZEN" },
      "i1",
      attachment.id,
    );

    expect(content.content.toString()).toBe("fake");
  });

  it("rejects partial coordinates", async () => {
    const { service } = setup();

    await expect(
      service.create(
        { userId: "citizen-1", role: "CITIZEN" },
        {
          title: "X",
          description: "Y",
          address: "Z",
          latitude: 40.4,
        },
      ),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("creates a notification when assignee changes on update", async () => {
    const { service, incidents, notifications } = setup();
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "Issue",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      reporterId: "citizen-1",
      assigneeId: null,
      createdAt: now,
      updatedAt: now,
    });

    await service.update(
      { userId: "admin-1", role: "ADMIN" },
      "i1",
      { assigneeId: "tech-1" },
    );

    const list = await notifications.listByUser("tech-1");
    expect(list).toHaveLength(1);
    expect(list[0]?.message).toBe("Te han asignado la incidencia «Issue»");
  });

  it("creates a notification when admin assigns on create", async () => {
    const { service, notifications } = setup();

    await service.create(
      { userId: "admin-1", role: "ADMIN" },
      {
        title: "Nueva",
        description: "Desc",
        address: "Calle 1",
        reporterId: "citizen-1",
        assigneeId: "tech-1",
      },
    );

    const list = await notifications.listByUser("tech-1");
    expect(list).toHaveLength(1);
  });

  it("does not notify when assignee is unchanged", async () => {
    const { service, incidents, notifications } = setup();
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "Issue",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      reporterId: "citizen-1",
      assigneeId: "tech-1",
      createdAt: now,
      updatedAt: now,
    });

    await service.update(
      { userId: "admin-1", role: "ADMIN" },
      "i1",
      { assigneeId: "tech-1", status: "IN_PROGRESS" },
    );

    expect(await notifications.listByUser("tech-1")).toHaveLength(0);
  });

  it("does not notify when actor self-assigns", async () => {
    const { service, incidents, notifications } = setup();
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "Issue",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      reporterId: "citizen-1",
      assigneeId: null,
      createdAt: now,
      updatedAt: now,
    });

    await service.update(
      { userId: "tech-1", role: "TECHNICIAN" },
      "i1",
      { assigneeId: "tech-1" },
    );

    expect(await notifications.listByUser("tech-1")).toHaveLength(0);
  });

  it("lists assignees for technician and admin", async () => {
    const { service } = setup();

    const assignees = await service.listAssignees({
      userId: "tech-1",
      role: "TECHNICIAN",
    });

    expect(assignees.map((u) => u.id).sort()).toEqual(["admin-1", "tech-1"]);
  });

  it("forbids citizens from listing assignees", async () => {
    const { service } = setup();

    await expect(
      service.listAssignees({ userId: "citizen-1", role: "CITIZEN" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("deletes incidents only for admin", async () => {
    const { service, incidents } = setup();
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "Issue",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      reporterId: "citizen-1",
      assigneeId: null,
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      service.delete({ userId: "tech-1", role: "TECHNICIAN" }, "i1"),
    ).rejects.toBeInstanceOf(ForbiddenError);

    await service.delete({ userId: "admin-1", role: "ADMIN" }, "i1");
    expect(await incidents.findById("i1")).toBeNull();
  });
});
