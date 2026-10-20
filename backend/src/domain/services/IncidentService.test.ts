import { describe, expect, it } from "vitest";
import { ForbiddenError, NotFoundError, ValidationError } from "../errors.js";
import { IncidentClassificationService } from "./IncidentClassificationService.js";
import { IncidentService } from "./IncidentService.js";
import { FakeFileStorage } from "../../test/FakeFileStorage.js";
import { FakeLlmService } from "../../test/FakeLlmService.js";
import { InMemoryIncidentAttachmentRepository } from "../../test/InMemoryIncidentAttachmentRepository.js";
import { InMemoryIncidentCategoryRepository } from "../../test/InMemoryIncidentCategoryRepository.js";
import { InMemoryIncidentClusterRepository } from "../../test/InMemoryIncidentClusterRepository.js";
import { InMemoryIncidentCommentRepository } from "../../test/InMemoryIncidentCommentRepository.js";
import { InMemoryIncidentRepository } from "../../test/InMemoryIncidentRepository.js";
import { InMemoryNotificationRepository } from "../../test/InMemoryNotificationRepository.js";
import { InMemoryUserRepository } from "../../test/InMemoryUserRepository.js";
import { demoUsers, seedDemoUsers } from "../../test/users.js";

function setup(llmResponse = "pong") {
  const users = new InMemoryUserRepository();
  const incidents = new InMemoryIncidentRepository();
  const categories = new InMemoryIncidentCategoryRepository();
  const attachments = new InMemoryIncidentAttachmentRepository();
  const notifications = new InMemoryNotificationRepository();
  const clusters = new InMemoryIncidentClusterRepository();
  const comments = new InMemoryIncidentCommentRepository();
  const files = new FakeFileStorage();
  const llm = new FakeLlmService(llmResponse);
  const classification = new IncidentClassificationService(llm, categories);
  const service = new IncidentService(
    incidents,
    attachments,
    users,
    files,
    notifications,
    categories,
    classification,
    null,
    clusters,
    comments,
  );

  seedDemoUsers(users, ["citizen", "technician", "admin", "techLead"]);

  return {
    service,
    incidents,
    categories,
    users,
    attachments,
    files,
    notifications,
    clusters,
    comments,
    llm,
    classification,
  };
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
    expect(created.priority).toBeUndefined();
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

  it("allows tech lead to create incidents with overrides", async () => {
    const { service } = setup();

    const created = await service.create(
      { userId: demoUsers.techLead.id, role: "TECH_LEAD" },
      {
        title: "Farola",
        description: "Rota",
        address: "Plaza",
        reporterId: "citizen-1",
        assigneeId: "tech-1",
        priority: "HIGH",
      },
    );

    expect(created).toMatchObject({
      reporterId: "citizen-1",
      assigneeId: "tech-1",
      priority: "HIGH",
    });
  });

  it("allows assigning a tech lead as assignee", async () => {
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
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    const updated = await service.update(
      { userId: "admin-1", role: "ADMIN" },
      "i1",
      { assigneeId: demoUsers.techLead.id },
    );

    expect(updated.assigneeId).toBe(demoUsers.techLead.id);
  });

  it("allows tech lead to delete incidents", async () => {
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
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    await service.delete(
      { userId: demoUsers.techLead.id, role: "TECH_LEAD" },
      "i1",
    );
    expect(await incidents.findById("i1")).toBeNull();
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
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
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
      priority: "MEDIUM",
      reporterId: "admin-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    const list = await service.list({ userId: "citizen-1", role: "CITIZEN" });
    expect(list.items).toHaveLength(1);
    expect(list.items[0]?.id).toBe("i1");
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

    const list = await service.list({ userId: "tech-1", role: "TECHNICIAN" });
    expect(list.items).toHaveLength(2);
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
      priority: "MEDIUM",
      reporterId: "admin-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      service.getById({ userId: "citizen-1", role: "CITIZEN" }, "i1"),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("lets technician self-assign an incident", async () => {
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
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    const updated = await service.update(
      { userId: "tech-1", role: "TECHNICIAN" },
      "i1",
      { assigneeId: "tech-1" },
    );

    expect(updated.assigneeId).toBe("tech-1");
    expect(updated.status).toBe("IN_PROGRESS");
  });

  it("lets technician self-assign with status in progress in same request", async () => {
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
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    const updated = await service.update(
      { userId: "tech-1", role: "TECHNICIAN" },
      "i1",
      { assigneeId: "tech-1", status: "IN_PROGRESS" },
    );

    expect(updated.assigneeId).toBe("tech-1");
    expect(updated.status).toBe("IN_PROGRESS");
  });

  it("forbids technician from resolving while self-assigning", async () => {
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
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      service.update(
        { userId: "tech-1", role: "TECHNICIAN" },
        "i1",
        { assigneeId: "tech-1", status: "RESOLVED" },
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("sets in progress when admin assigns a technician", async () => {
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
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    const updated = await service.update(
      { userId: "admin-1", role: "ADMIN" },
      "i1",
      { assigneeId: "tech-1" },
    );

    expect(updated.assigneeId).toBe("tech-1");
    expect(updated.status).toBe("IN_PROGRESS");
  });

  it("lets assigned technician mark incident as resolved", async () => {
    const { service, incidents } = setup();
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "Issue",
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

    const updated = await service.update(
      { userId: "tech-1", role: "TECHNICIAN" },
      "i1",
      { status: "RESOLVED" },
    );

    expect(updated.status).toBe("RESOLVED");
  });

  it("forbids technician from resolving open incidents directly", async () => {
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
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: "tech-1",
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      service.update(
        { userId: "tech-1", role: "TECHNICIAN" },
        "i1",
        { status: "RESOLVED" },
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("forbids technician from assigning incidents to others", async () => {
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
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      service.update(
        { userId: "tech-1", role: "TECHNICIAN" },
        "i1",
        { assigneeId: "admin-1" },
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("forbids technician from changing status unless assigned to them", async () => {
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
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      service.update(
        { userId: "tech-1", role: "TECHNICIAN" },
        "i1",
        { status: "RESOLVED" },
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("forbids technician from setting statuses other than resolved", async () => {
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
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: "tech-1",
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      service.update(
        { userId: "tech-1", role: "TECHNICIAN" },
        "i1",
        { status: "IN_PROGRESS" },
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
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
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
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

  it("prevents technician from updating closed incidents even when assigned", async () => {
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
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: "tech-1",
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      service.update(
        { userId: "tech-1", role: "TECHNICIAN" },
        "i1",
        { priority: "HIGH" },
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
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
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

  it("forbids citizen from uploading attachments on closed incidents", async () => {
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
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: "tech-1",
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      service.addAttachment(
        { userId: "citizen-1", role: "CITIZEN" },
        "i1",
        {
          fileName: "photo.jpg",
          mimeType: "image/jpeg",
          sizeBytes: 4,
          content: Buffer.from("fake"),
        },
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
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

  it("creates an incident with Miranda coordinates", async () => {
    const { service } = setup();

    const created = await service.create(
      { userId: "citizen-1", role: "CITIZEN" },
      {
        title: "Farola",
        description: "No enciende",
        address: "Plaza de España, Miranda de Ebro",
        latitude: 42.687,
        longitude: -2.945,
      },
    );

    expect(created.latitude).toBe(42.687);
    expect(created.longitude).toBe(-2.945);
  });

  it("rejects coordinates outside Miranda bounds", async () => {
    const { service } = setup();

    await expect(
      service.create(
        { userId: "citizen-1", role: "CITIZEN" },
        {
          title: "X",
          description: "Y",
          address: "Z",
          latitude: 40.4168,
          longitude: -3.7038,
        },
      ),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects non-finite coordinates", async () => {
    const { service } = setup();

    await expect(
      service.create(
        { userId: "citizen-1", role: "CITIZEN" },
        {
          title: "X",
          description: "Y",
          address: "Z",
          latitude: Number.NaN,
          longitude: -2.945,
        },
      ),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects coordinates outside geographic range", async () => {
    const { service } = setup();

    await expect(
      service.create(
        { userId: "citizen-1", role: "CITIZEN" },
        {
          title: "X",
          description: "Y",
          address: "Z",
          latitude: 91,
          longitude: -2.945,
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
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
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

  it("removes assignment notification when assignee is cleared", async () => {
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
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    await service.update(
      { userId: "admin-1", role: "ADMIN" },
      "i1",
      { assigneeId: "tech-1" },
    );
    expect(await notifications.listByUser("tech-1")).toHaveLength(1);

    await service.update(
      { userId: "admin-1", role: "ADMIN" },
      "i1",
      { assigneeId: null },
    );

    expect(await notifications.listByUser("tech-1")).toHaveLength(0);
  });

  it("removes assignment notification from previous assignee when reassigned", async () => {
    const { service, incidents, notifications, users } = setup();
    const now = new Date();
    users.seed({
      id: "tech-2",
      email: "tech2@example.com",
      name: "Tech Two",
      role: "TECHNICIAN",
      passwordHash: "hash",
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
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    await service.update(
      { userId: "admin-1", role: "ADMIN" },
      "i1",
      { assigneeId: "tech-1" },
    );
    expect(await notifications.listByUser("tech-1")).toHaveLength(1);

    await service.update(
      { userId: "admin-1", role: "ADMIN" },
      "i1",
      { assigneeId: "tech-2" },
    );

    expect(await notifications.listByUser("tech-1")).toHaveLength(0);
    expect(await notifications.listByUser("tech-2")).toHaveLength(1);
  });

  it("notifies all admins when technician marks incident as resolved", async () => {
    const { service, incidents, notifications, users } = setup();
    users.seed({
      id: "admin-2",
      email: "admin2@admin.com",
      name: "Admin Two",
      role: "ADMIN",
      passwordHash: "hash",
    });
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

    await service.update(
      { userId: "tech-1", role: "TECHNICIAN" },
      "i1",
      { status: "RESOLVED" },
    );

    const admin1 = await notifications.listByUser("admin-1");
    const admin2 = await notifications.listByUser("admin-2");
    const techLead = await notifications.listByUser(demoUsers.techLead.id);
    expect(admin1).toHaveLength(1);
    expect(admin1[0]).toMatchObject({
      type: "INCIDENT_RESOLVED",
      incidentId: "i1",
      message: "La incidencia «Farola» ha sido resuelta",
    });
    expect(admin2).toHaveLength(1);
    expect(admin2[0]?.type).toBe("INCIDENT_RESOLVED");
    expect(techLead).toHaveLength(1);
    expect(techLead[0]?.type).toBe("INCIDENT_RESOLVED");
    expect(await notifications.listByUser("tech-1")).toHaveLength(0);
    expect(await notifications.listByUser("citizen-1")).toHaveLength(0);
  });

  it("does not notify the admin actor when they mark incident as resolved", async () => {
    const { service, incidents, notifications, users } = setup();
    users.seed({
      id: "admin-2",
      email: "admin2@admin.com",
      name: "Admin Two",
      role: "ADMIN",
      passwordHash: "hash",
    });
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "Bache",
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

    await service.update(
      { userId: "admin-1", role: "ADMIN" },
      "i1",
      { status: "RESOLVED" },
    );

    expect(await notifications.listByUser("admin-1")).toHaveLength(0);
    const admin2 = await notifications.listByUser("admin-2");
    expect(admin2).toHaveLength(1);
    expect(admin2[0]?.type).toBe("INCIDENT_RESOLVED");
  });

  it("notifies the reporter when admin closes an incident", async () => {
    const { service, incidents, notifications } = setup();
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

    await service.update(
      { userId: "admin-1", role: "ADMIN" },
      "i1",
      { status: "CLOSED" },
    );

    const citizen = await notifications.listByUser("citizen-1");
    expect(citizen).toHaveLength(1);
    expect(citizen[0]).toMatchObject({
      type: "INCIDENT_CLOSED",
      incidentId: "i1",
      message: "Tu incidencia «Basura» ha sido cerrada",
    });
    expect(await notifications.listByUser("admin-1")).toHaveLength(0);
  });

  it("requires closeCluster when closing an incident in a cluster", async () => {
    const { service, incidents, clusters } = setup();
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

    await expect(
      service.update(
        { userId: "admin-1", role: "ADMIN" },
        "i1",
        { status: "CLOSED" },
      ),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("removes the incident from its cluster when closeCluster is false", async () => {
    const { service, incidents, clusters, notifications } = setup();
    const now = new Date();
    for (const id of ["i1", "i2"]) {
      incidents.seed({
        id,
        title: `Issue ${id}`,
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
        title: `Issue ${id}`,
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

    const updated = await service.update(
      { userId: "admin-1", role: "ADMIN" },
      "i1",
      { status: "CLOSED", closeCluster: false },
    );

    expect(updated.status).toBe("CLOSED");
    expect(await clusters.hasMember("c1", "i1")).toBe(false);
    expect(await clusters.hasMember("c1", "i2")).toBe(true);
    expect(await clusters.findByIdWithMembers("c1")).not.toBeNull();
    expect(await notifications.listByUser("citizen-1")).toHaveLength(1);
  });

  it("deletes an empty cluster after closeCluster false on the last member", async () => {
    const { service, incidents, clusters } = setup();
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "Solo",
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
      title: "Solo",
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

    await service.update(
      { userId: "admin-1", role: "ADMIN" },
      "i1",
      { status: "CLOSED", closeCluster: false },
    );

    expect(await clusters.findByIdWithMembers("c1")).toBeNull();
  });

  it("closes all cluster members and deletes the cluster when closeCluster is true", async () => {
    const { service, incidents, clusters, notifications, users } = setup();
    users.seed({
      id: "citizen-2",
      email: "c2@example.com",
      passwordHash: "x",
      name: "Citizen 2",
      role: "CITIZEN",
    });
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "Uno",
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
    incidents.seed({
      id: "i2",
      title: "Dos",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "IN_PROGRESS",
      priority: "MEDIUM",
      reporterId: "citizen-2",
      assigneeId: "tech-1",
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });
    for (const [id, title, status] of [
      ["i1", "Uno", "RESOLVED"],
      ["i2", "Dos", "IN_PROGRESS"],
    ] as const) {
      clusters.seedIncident({
        id,
        title,
        address: "a",
        status,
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

    await service.update(
      { userId: "admin-1", role: "ADMIN" },
      "i1",
      { status: "CLOSED", closeCluster: true },
    );

    expect((await incidents.findById("i1"))?.status).toBe("CLOSED");
    expect((await incidents.findById("i2"))?.status).toBe("CLOSED");
    expect(await clusters.findByIdWithMembers("c1")).toBeNull();
    expect(await notifications.listByUser("citizen-1")).toHaveLength(1);
    expect(await notifications.listByUser("citizen-2")).toHaveLength(1);
  });

  it("does not create status notifications when status is unchanged", async () => {
    const { service, incidents, notifications } = setup();
    const now = new Date();
    incidents.seed({
      id: "i1",
      title: "Issue",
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

    await service.update(
      { userId: "admin-1", role: "ADMIN" },
      "i1",
      { status: "RESOLVED" },
    );

    expect(await notifications.listByUser("admin-1")).toHaveLength(0);
    expect(await notifications.listByUser("citizen-1")).toHaveLength(0);
  });

  it("does not notify on transition to in progress", async () => {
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
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: "tech-1",
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    await service.update(
      { userId: "admin-1", role: "ADMIN" },
      "i1",
      { status: "IN_PROGRESS" },
    );

    expect(await notifications.listByUser("admin-1")).toHaveLength(0);
    expect(await notifications.listByUser("citizen-1")).toHaveLength(0);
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
      status: "IN_PROGRESS",
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: "tech-1",
      categoryId: null,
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
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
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

  it("lists only the current technician as assignee", async () => {
    const { service } = setup();

    const assignees = await service.listAssignees({
      userId: "tech-1",
      role: "TECHNICIAN",
    });

    expect(assignees).toEqual([
      expect.objectContaining({ id: "tech-1", role: "TECHNICIAN" }),
    ]);
  });

  it("lists all technicians and admins for admin", async () => {
    const { service } = setup();

    const assignees = await service.listAssignees({
      userId: "admin-1",
      role: "ADMIN",
    });

    expect(assignees.map((u) => u.id).sort()).toEqual([
      "admin-1",
      "tech-1",
      "tech-lead-1",
    ]);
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
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      service.delete({ userId: "tech-1", role: "TECHNICIAN" }, "i1"),
    ).rejects.toBeInstanceOf(ForbiddenError);

    await service.delete({ userId: "admin-1", role: "ADMIN" }, "i1");
    expect(await incidents.findById("i1")).toBeNull();
  });

  it("creates an incident with AI-assigned category for citizens", async () => {
    const { service, categories } = setup(
      '{"categoryId":"cat-1","priority":"HIGH"}',
    );
    const now = new Date();
    categories.seed({
      id: "cat-1",
      slug: "lighting",
      name: "Alumbrado público",
      createdAt: now,
      updatedAt: now,
    });

    const created = await service.create(
      { userId: "citizen-1", role: "CITIZEN" },
      {
        title: "Farola",
        description: "Apagada",
        address: "Plaza 1",
      },
    );

    expect(created.categoryId).toBe("cat-1");
    expect(created.categoryName).toBe("Alumbrado público");
    expect(created.priority).toBeUndefined();
  });

  it("creates without category when classification returns null", async () => {
    const { service, llm } = setup();
    llm.setAvailable(false);

    const created = await service.create(
      { userId: "citizen-1", role: "CITIZEN" },
      {
        title: "Farola",
        description: "Apagada",
        address: "Plaza 1",
      },
    );

    expect(created.categoryId).toBeNull();
  });

  it("defaults priority to MEDIUM when AI unavailable and omits it for citizens", async () => {
    const { service, llm, incidents } = setup();
    llm.setAvailable(false);

    const created = await service.create(
      { userId: "citizen-1", role: "CITIZEN" },
      {
        title: "Farola",
        description: "Apagada",
        address: "Plaza 1",
      },
    );

    expect(created.priority).toBeUndefined();
    const stored = await incidents.findById(created.id);
    expect(stored?.priority).toBe("MEDIUM");
  });

  it("includes priority for technicians and admins", async () => {
    const { service, categories } = setup(
      '{"categoryId":"cat-1","priority":"CRITICAL"}',
    );
    const now = new Date();
    categories.seed({
      id: "cat-1",
      slug: "lighting",
      name: "Alumbrado público",
      createdAt: now,
      updatedAt: now,
    });

    const created = await service.create(
      { userId: "admin-1", role: "ADMIN" },
      {
        title: "Farola",
        description: "Apagada",
        address: "Plaza 1",
      },
    );

    expect(created.priority).toBe("CRITICAL");

    const asTech = await service.getById(
      { userId: "tech-1", role: "TECHNICIAN" },
      created.id,
    );
    expect(asTech.priority).toBe("CRITICAL");
  });

  it("lets admin set priority on create", async () => {
    const { service, categories, llm } = setup(
      '{"categoryId":"cat-1","priority":"LOW"}',
    );
    const now = new Date();
    categories.seed({
      id: "cat-1",
      slug: "lighting",
      name: "Alumbrado público",
      createdAt: now,
      updatedAt: now,
    });

    const created = await service.create(
      { userId: "admin-1", role: "ADMIN" },
      {
        title: "Farola",
        description: "Apagada",
        address: "Plaza 1",
        priority: "HIGH",
      },
    );

    expect(created.priority).toBe("HIGH");
    expect(created.categoryId).toBe("cat-1");
  });

  it("forbids citizens from setting priority on create", async () => {
    const { service } = setup();

    await expect(
      service.create(
        { userId: "citizen-1", role: "CITIZEN" },
        {
          title: "Farola",
          description: "Apagada",
          address: "Plaza 1",
          priority: "HIGH",
        },
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("lets admin set category on create without calling AI", async () => {
    const { service, categories, llm } = setup(
      '{"categoryId":"cat-2","priority":"LOW"}',
    );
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
    llm.setError(new Error("should not be called"));

    const created = await service.create(
      { userId: "admin-1", role: "ADMIN" },
      {
        title: "Farola",
        description: "Apagada",
        address: "Plaza 1",
        categoryId: "cat-1",
        priority: "MEDIUM",
      },
    );

    expect(created.categoryId).toBe("cat-1");
    expect(created.priority).toBe("MEDIUM");
  });

  it("updates priority on incident", async () => {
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
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: "tech-1",
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    const updated = await service.update(
      { userId: "tech-1", role: "TECHNICIAN" },
      "i1",
      { priority: "HIGH" },
    );

    expect(updated.priority).toBe("HIGH");
  });

  it("forbids unassigned technicians from updating priority", async () => {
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
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      service.update(
        { userId: "tech-1", role: "TECHNICIAN" },
        "i1",
        { priority: "HIGH" },
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("forbids citizens from setting category on create", async () => {
    const { service, categories } = setup();
    const now = new Date();
    categories.seed({
      id: "cat-1",
      slug: "lighting",
      name: "Alumbrado público",
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      service.create(
        { userId: "citizen-1", role: "CITIZEN" },
        {
          title: "Farola",
          description: "Apagada",
          address: "Plaza 1",
          categoryId: "cat-1",
        },
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("rejects admin create with unknown category", async () => {
    const { service } = setup();

    await expect(
      service.create(
        { userId: "admin-1", role: "ADMIN" },
        {
          title: "Farola",
          description: "Apagada",
          address: "Plaza 1",
          categoryId: "missing",
        },
      ),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("updates category on incident", async () => {
    const { service, incidents, categories } = setup();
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

    const updated = await service.update(
      { userId: "admin-1", role: "ADMIN" },
      "i1",
      { categoryId: "cat-2" },
    );

    expect(updated.categoryId).toBe("cat-2");
  });

  it("clears category when updated with null", async () => {
    const { service, incidents, categories } = setup();
    const now = new Date();
    categories.seed({
      id: "cat-1",
      slug: "lighting",
      name: "Alumbrado público",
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

    const updated = await service.update(
      { userId: "admin-1", role: "ADMIN" },
      "i1",
      { categoryId: null },
    );

    expect(updated.categoryId).toBeNull();
  });

  it("filters incidents by category", async () => {
    const { service, incidents, categories } = setup();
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
      title: "Lighting",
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
    incidents.seed({
      id: "i2",
      title: "Waste",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "OPEN",
      priority: "MEDIUM",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: "cat-2",
      createdAt: now,
      updatedAt: now,
    });

    const list = await service.list(
      { userId: "tech-1", role: "TECHNICIAN" },
      { categoryId: "cat-1" },
    );

    expect(list.items).toHaveLength(1);
    expect(list.items[0]?.id).toBe("i1");
  });

  it("filters incidents by status and priority", async () => {
    const { service, incidents } = setup();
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
    incidents.seed({
      id: "i3",
      title: "Resolved high",
      description: "d",
      address: "a",
      latitude: null,
      longitude: null,
      status: "RESOLVED",
      priority: "HIGH",
      reporterId: "citizen-1",
      assigneeId: null,
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    const byStatus = await service.list(
      { userId: "tech-1", role: "TECHNICIAN" },
      { status: "OPEN" },
    );
    expect(byStatus.items.map((item) => item.id).sort()).toEqual(["i1", "i2"]);

    const byPriority = await service.list(
      { userId: "tech-1", role: "TECHNICIAN" },
      { priority: "HIGH" },
    );
    expect(byPriority.items.map((item) => item.id).sort()).toEqual([
      "i2",
      "i3",
    ]);
  });

  it("rejects list filter with invalid status or priority", async () => {
    const { service } = setup();

    await expect(
      service.list(
        { userId: "tech-1", role: "TECHNICIAN" },
        { status: "NOPE" as "OPEN" },
      ),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      service.list(
        { userId: "tech-1", role: "TECHNICIAN" },
        { priority: "URGENT" as "HIGH" },
      ),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects list filter with unknown category", async () => {
    const { service } = setup();

    await expect(
      service.list(
        { userId: "tech-1", role: "TECHNICIAN" },
        { categoryId: "missing" },
      ),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("returns assignee name in list items", async () => {
    const { service, incidents } = setup();
    const now = new Date();
    incidents.registerAssigneeName("tech-1", "Técnico");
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
      assigneeId: "tech-1",
      categoryId: null,
      createdAt: now,
      updatedAt: now,
    });

    const list = await service.list({ userId: "admin-1", role: "ADMIN" });

    expect(list.items[0]?.assigneeName).toBe("Técnico");
  });

  it("filters incidents by assignee", async () => {
    const { service, incidents } = setup();
    const now = new Date();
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
      title: "Assigned",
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

    const byAssignee = await service.list(
      { userId: "admin-1", role: "ADMIN" },
      { assigneeId: "tech-1" },
    );
    expect(byAssignee.items).toHaveLength(1);
    expect(byAssignee.items[0]?.id).toBe("i2");

    const unassigned = await service.list(
      { userId: "admin-1", role: "ADMIN" },
      { assigneeId: "unassigned" },
    );
    expect(unassigned.items).toHaveLength(1);
    expect(unassigned.items[0]?.id).toBe("i1");
  });

  it("rejects list filter with unknown assignee", async () => {
    const { service } = setup();

    await expect(
      service.list(
        { userId: "admin-1", role: "ADMIN" },
        { assigneeId: "missing" },
      ),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  describe("return incident", () => {
    function seedResolvedAssigned(
      incidents: InMemoryIncidentRepository,
      overrides: { status?: "RESOLVED" | "CLOSED"; title?: string } = {},
    ) {
      const now = new Date();
      incidents.seed({
        id: "i1",
        title: overrides.title ?? "Farola",
        description: "d",
        address: "a",
        latitude: null,
        longitude: null,
        status: overrides.status ?? "RESOLVED",
        priority: "MEDIUM",
        reporterId: "citizen-1",
        assigneeId: "tech-1",
        categoryId: null,
        createdAt: now,
        updatedAt: now,
      });
    }

    it("requires returnComment when admin returns RESOLVED to IN_PROGRESS", async () => {
      const { service, incidents } = setup();
      seedResolvedAssigned(incidents);

      await expect(
        service.update(
          { userId: "admin-1", role: "ADMIN" },
          "i1",
          { status: "IN_PROGRESS" },
        ),
      ).rejects.toBeInstanceOf(ValidationError);
    });

    it("returns RESOLVED to IN_PROGRESS with comment and notifies assignee", async () => {
      const { service, incidents, comments, notifications } = setup();
      seedResolvedAssigned(incidents);

      const updated = await service.update(
        { userId: "admin-1", role: "ADMIN" },
        "i1",
        {
          status: "IN_PROGRESS",
          returnComment: "  Sigue sin resolverse  ",
        },
      );

      expect(updated.status).toBe("IN_PROGRESS");
      const history = await comments.listByIncident("i1");
      expect(history).toHaveLength(1);
      expect(history[0]).toMatchObject({
        authorId: "admin-1",
        body: "Sigue sin resolverse",
        kind: "RETURN",
      });
      const techNotifs = await notifications.listByUser("tech-1");
      expect(techNotifs).toHaveLength(1);
      expect(techNotifs[0]).toMatchObject({
        type: "INCIDENT_RETURNED",
        incidentId: "i1",
        message: "Te han devuelto la incidencia «Farola»",
      });
    });

    it("requires returnComment for CLOSED to IN_PROGRESS with assignee", async () => {
      const { service, incidents } = setup();
      seedResolvedAssigned(incidents, { status: "CLOSED" });

      await expect(
        service.update(
          { userId: demoUsers.techLead.id, role: "TECH_LEAD" },
          "i1",
          { status: "IN_PROGRESS" },
        ),
      ).rejects.toBeInstanceOf(ValidationError);
    });

    it("returns CLOSED to IN_PROGRESS with comment and notifies assignee", async () => {
      const { service, incidents, comments, notifications } = setup();
      seedResolvedAssigned(incidents, { status: "CLOSED", title: "Basura" });

      await service.update(
        { userId: demoUsers.techLead.id, role: "TECH_LEAD" },
        "i1",
        {
          status: "IN_PROGRESS",
          returnComment: "Se reabre: no estaba cerrada bien",
        },
      );

      expect((await comments.listByIncident("i1"))[0]?.kind).toBe("RETURN");
      expect(await notifications.listByUser("tech-1")).toHaveLength(1);
    });

    it("requires returnComment for RESOLVED to OPEN with assignee", async () => {
      const { service, incidents } = setup();
      seedResolvedAssigned(incidents);

      await expect(
        service.update(
          { userId: "admin-1", role: "ADMIN" },
          "i1",
          { status: "OPEN" },
        ),
      ).rejects.toBeInstanceOf(ValidationError);
    });

    it("returns RESOLVED to OPEN with comment and notifies assignee", async () => {
      const { service, incidents, comments, notifications } = setup();
      seedResolvedAssigned(incidents);

      await service.update(
        { userId: "admin-1", role: "ADMIN" },
        "i1",
        { status: "OPEN", returnComment: "Hay que reasignar flujo" },
      );

      expect((await comments.listByIncident("i1"))[0]?.body).toBe(
        "Hay que reasignar flujo",
      );
      expect(await notifications.listByUser("tech-1")).toHaveLength(1);
    });

    it("does not require returnComment when returning without assignee", async () => {
      const { service, incidents, comments, notifications } = setup();
      const now = new Date();
      incidents.seed({
        id: "i1",
        title: "Sin asignar",
        description: "d",
        address: "a",
        latitude: null,
        longitude: null,
        status: "RESOLVED",
        priority: "MEDIUM",
        reporterId: "citizen-1",
        assigneeId: null,
        categoryId: null,
        createdAt: now,
        updatedAt: now,
      });

      const updated = await service.update(
        { userId: "admin-1", role: "ADMIN" },
        "i1",
        { status: "IN_PROGRESS" },
      );

      expect(updated.status).toBe("IN_PROGRESS");
      expect(await comments.listByIncident("i1")).toHaveLength(0);
      expect(await notifications.listByUser("tech-1")).toHaveLength(0);
    });

    it("does not require returnComment for other status changes", async () => {
      const { service, incidents, comments, notifications } = setup();
      const now = new Date();
      incidents.seed({
        id: "i1",
        title: "Cierre",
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

      await service.update(
        { userId: "admin-1", role: "ADMIN" },
        "i1",
        { status: "CLOSED" },
      );

      expect(await comments.listByIncident("i1")).toHaveLength(0);
      expect(await notifications.listByUser("tech-1")).toHaveLength(0);
    });
  });

  describe("classifyBulk", () => {
    it("classifies multiple incidents", async () => {
      const { service, incidents, categories, llm } = setup(
        '{"categoryId":"cat-roads","priority":"HIGH"}',
      );
      const now = new Date();
      categories.seed({
        id: "cat-roads",
        slug: "roads",
        name: "Vías públicas",
        createdAt: now,
        updatedAt: now,
      });
      incidents.seed({
        id: "i1",
        title: "Bache",
        description: "Un bache",
        address: "Calle 1",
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
        title: "Acera rota",
        description: "Acera",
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

      const result = await service.classifyBulk(
        { userId: "admin-1", role: "ADMIN" },
        { incidentIds: ["i1", "i2"] },
      );

      expect(result.classified).toBe(2);
      expect(result.failed).toBe(0);
      expect(result.skipped).toBe(0);
      expect(result.results).toHaveLength(2);
      expect(result.results[0]?.categoryId).toBe("cat-roads");
      expect(result.results[0]?.priority).toBe("HIGH");

      const stored = await incidents.findById("i1");
      expect(stored?.priority).toBe("HIGH");
    });

    it("skips missing incidents", async () => {
      const { service, llm } = setup(
        '{"categoryId":"cat-1","priority":"LOW"}',
      );

      const result = await service.classifyBulk(
        { userId: "admin-1", role: "ADMIN" },
        { incidentIds: ["nonexistent"] },
      );

      expect(result.skipped).toBe(1);
      expect(result.results[0]?.status).toBe("skipped");
    });

    it("reports failed when classify returns null", async () => {
      const { service, incidents, llm } = setup("pong");
      const now = new Date();
      llm.setResponse("invalid json");
      incidents.seed({
        id: "i1",
        title: "Test",
        description: "Test",
        address: "Addr",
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

      const result = await service.classifyBulk(
        { userId: "admin-1", role: "ADMIN" },
        { incidentIds: ["i1"] },
      );

      expect(result.failed).toBe(1);
      expect(result.results[0]?.status).toBe("failed");
    });

    it("rejects non-admin", async () => {
      const { service } = setup();

      await expect(
        service.classifyBulk(
          { userId: "citizen-1", role: "CITIZEN" },
          { incidentIds: ["i1"] },
        ),
      ).rejects.toBeInstanceOf(ForbiddenError);
    });

    it("allows tech lead to classify", async () => {
      const { service, incidents, categories } = setup();
      const now = new Date();
      categories.seed({
        id: "cat-1",
        slug: "lighting",
        name: "Alumbrado",
        createdAt: now,
        updatedAt: now,
      });
      incidents.seed({
        id: "i1",
        title: "Farola",
        description: "Rota",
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

      const result = await service.classifyBulk(
        { userId: demoUsers.techLead.id, role: "TECH_LEAD" },
        { incidentIds: ["i1"] },
      );

      expect(result.classified + result.failed + result.skipped).toBe(1);
    });

    it("throws ServiceUnavailableError when LLM is unavailable", async () => {
      const { service, llm } = setup();
      llm.setAvailable(false);

      await expect(
        service.classifyBulk(
          { userId: "admin-1", role: "ADMIN" },
          { incidentIds: ["i1"] },
        ),
      ).rejects.toThrow("LLM is not configured");
    });

    it("classifies all unclassified incidents", async () => {
      const { service, incidents, categories } = setup(
        '{"categoryId":"cat-roads","priority":"HIGH"}',
      );
      const now = new Date();
      categories.seed({
        id: "cat-roads",
        slug: "roads",
        name: "Vías públicas",
        createdAt: now,
        updatedAt: now,
      });
      incidents.seed({
        id: "i-unclassified",
        title: "Bache",
        description: "Un bache",
        address: "Calle 1",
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
        id: "i-classified",
        title: "Ya clasificada",
        description: "Con categoría",
        address: "Calle 2",
        latitude: null,
        longitude: null,
        status: "OPEN",
        priority: "LOW",
        reporterId: "citizen-1",
        assigneeId: null,
        categoryId: "cat-roads",
        createdAt: now,
        updatedAt: now,
      });

      const result = await service.classifyBulk(
        { userId: "admin-1", role: "ADMIN" },
        { allUnclassified: true },
      );

      expect(result.classified).toBe(1);
      expect(result.results).toHaveLength(1);
      expect(result.results[0]?.id).toBe("i-unclassified");
      const stored = await incidents.findById("i-unclassified");
      expect(stored?.categoryId).toBe("cat-roads");
      const untouched = await incidents.findById("i-classified");
      expect(untouched?.priority).toBe("LOW");
    });

    it("returns empty result when no unclassified incidents", async () => {
      const { service, incidents, categories } = setup(
        '{"categoryId":"cat-roads","priority":"HIGH"}',
      );
      const now = new Date();
      categories.seed({
        id: "cat-roads",
        slug: "roads",
        name: "Vías públicas",
        createdAt: now,
        updatedAt: now,
      });
      incidents.seed({
        id: "i1",
        title: "Ya clasificada",
        description: "d",
        address: "a",
        latitude: null,
        longitude: null,
        status: "OPEN",
        priority: "MEDIUM",
        reporterId: "citizen-1",
        assigneeId: null,
        categoryId: "cat-roads",
        createdAt: now,
        updatedAt: now,
      });

      const result = await service.classifyBulk(
        { userId: "admin-1", role: "ADMIN" },
        { allUnclassified: true },
      );

      expect(result.classified).toBe(0);
      expect(result.failed).toBe(0);
      expect(result.skipped).toBe(0);
      expect(result.results).toHaveLength(0);
    });

    it("limits allUnclassified to 50 incidents", async () => {
      const { service, incidents, categories } = setup(
        '{"categoryId":"cat-roads","priority":"HIGH"}',
      );
      const now = new Date();
      categories.seed({
        id: "cat-roads",
        slug: "roads",
        name: "Vías públicas",
        createdAt: now,
        updatedAt: now,
      });
      for (let i = 0; i < 51; i++) {
        incidents.seed({
          id: `i-${i}`,
          title: `Incidencia ${i}`,
          description: "d",
          address: "a",
          latitude: null,
          longitude: null,
          status: "OPEN",
          priority: "MEDIUM",
          reporterId: "citizen-1",
          assigneeId: null,
          categoryId: null,
          createdAt: new Date(now.getTime() + i),
          updatedAt: now,
        });
      }

      const result = await service.classifyBulk(
        { userId: "admin-1", role: "ADMIN" },
        { allUnclassified: true },
      );

      expect(result.results).toHaveLength(50);
      expect(result.classified).toBe(50);
    });
  });
});
