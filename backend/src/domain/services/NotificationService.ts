import { toPublicNotification, type PublicNotification } from "../entities/Notification.js";
import { ForbiddenError, NotFoundError } from "../errors.js";
import type { NotificationRepository } from "../repositories/NotificationRepository.js";

export type NotificationActor = {
  userId: string;
};

export class NotificationService {
  constructor(private readonly notifications: NotificationRepository) {}

  async list(actor: NotificationActor): Promise<PublicNotification[]> {
    const rows = await this.notifications.listByUser(actor.userId);
    return rows.map(toPublicNotification);
  }

  async markRead(
    actor: NotificationActor,
    id: string,
  ): Promise<PublicNotification> {
    const notification = await this.notifications.findById(id);
    if (!notification) {
      throw new NotFoundError("Notification not found");
    }
    if (notification.userId !== actor.userId) {
      throw new ForbiddenError();
    }
    const updated = await this.notifications.markRead(id, new Date());
    return toPublicNotification(updated);
  }

  async markAllRead(actor: NotificationActor): Promise<void> {
    await this.notifications.markAllRead(actor.userId, new Date());
  }
}
