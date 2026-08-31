import { describe, expect, it } from "vitest";
import { ForbiddenError, NotFoundError } from "../errors.js";
import { NotificationService } from "./NotificationService.js";
import { InMemoryNotificationRepository } from "../../test/InMemoryNotificationRepository.js";

function setup() {
  const notifications = new InMemoryNotificationRepository();
  const service = new NotificationService(notifications);

  return { service, notifications };
}

describe("NotificationService", () => {
  it("lists only the actor notifications", async () => {
    const { service, notifications } = setup();
    await notifications.create({
      userId: "tech-1",
      type: "INCIDENT_ASSIGNED",
      incidentId: "i1",
      message: "Te han asignado la incidencia «Issue»",
    });
    await notifications.create({
      userId: "tech-2",
      type: "INCIDENT_ASSIGNED",
      incidentId: "i2",
      message: "Otra",
    });

    const list = await service.list({ userId: "tech-1" });
    expect(list).toHaveLength(1);
    expect(list[0]?.incidentId).toBe("i1");
  });

  it("marks a notification as read for its owner", async () => {
    const { service, notifications } = setup();
    const created = await notifications.create({
      userId: "tech-1",
      type: "INCIDENT_ASSIGNED",
      incidentId: "i1",
      message: "Te han asignado la incidencia «Issue»",
    });

    const updated = await service.markRead(
      { userId: "tech-1" },
      created.id,
    );

    expect(updated.readAt).not.toBeNull();
  });

  it("forbids marking another user notification", async () => {
    const { service, notifications } = setup();
    const created = await notifications.create({
      userId: "tech-1",
      type: "INCIDENT_ASSIGNED",
      incidentId: "i1",
      message: "Te han asignado la incidencia «Issue»",
    });

    await expect(
      service.markRead({ userId: "tech-2" }, created.id),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("returns not found for missing notification", async () => {
    const { service } = setup();

    await expect(
      service.markRead({ userId: "tech-1" }, "missing"),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("marks all notifications as read for the actor", async () => {
    const { service, notifications } = setup();
    await notifications.create({
      userId: "tech-1",
      type: "INCIDENT_ASSIGNED",
      incidentId: "i1",
      message: "Uno",
    });
    await notifications.create({
      userId: "tech-1",
      type: "INCIDENT_ASSIGNED",
      incidentId: "i2",
      message: "Dos",
    });

    await service.markAllRead({ userId: "tech-1" });
    const list = await service.list({ userId: "tech-1" });
    expect(list.every((item) => item.readAt !== null)).toBe(true);
  });
});
