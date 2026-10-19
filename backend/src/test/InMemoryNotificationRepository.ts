import type {
  Notification,
  NotificationType,
} from "../domain/entities/Notification.js";
import type {
  CreateNotificationInput,
  NotificationRepository,
} from "../domain/repositories/NotificationRepository.js";

export class InMemoryNotificationRepository implements NotificationRepository {
  private notifications = new Map<string, Notification>();
  private seq = 0;

  seed(notification: Notification): void {
    this.notifications.set(notification.id, { ...notification });
  }

  async create(input: CreateNotificationInput): Promise<Notification> {
    this.seq += 1;
    const notification: Notification = {
      id: `notification-${this.seq}`,
      userId: input.userId,
      type: input.type,
      incidentId: input.incidentId,
      message: input.message,
      readAt: null,
      createdAt: new Date(),
    };
    this.notifications.set(notification.id, notification);
    return { ...notification };
  }

  async listByUser(userId: string): Promise<Notification[]> {
    return [...this.notifications.values()]
      .filter((n) => n.userId === userId)
      .map((n) => ({ ...n }))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async findById(id: string): Promise<Notification | null> {
    const notification = this.notifications.get(id);
    return notification ? { ...notification } : null;
  }

  async findLatestByType(type: NotificationType): Promise<Notification | null> {
    let latest: Notification | null = null;
    for (const notification of this.notifications.values()) {
      if (notification.type !== type) {
        continue;
      }
      if (!latest || notification.createdAt > latest.createdAt) {
        latest = notification;
      }
    }
    return latest ? { ...latest } : null;
  }

  async markRead(id: string, readAt: Date): Promise<Notification> {
    const existing = this.notifications.get(id);
    if (!existing) {
      throw new Error(`Notification ${id} not found`);
    }
    const updated = { ...existing, readAt };
    this.notifications.set(id, updated);
    return { ...updated };
  }

  async markAllRead(userId: string, readAt: Date): Promise<void> {
    for (const [id, notification] of this.notifications) {
      if (notification.userId === userId && notification.readAt === null) {
        this.notifications.set(id, { ...notification, readAt });
      }
    }
  }

  async deleteByIncidentAndUser(
    incidentId: string,
    userId: string,
    type: Notification["type"],
  ): Promise<void> {
    for (const [id, notification] of this.notifications) {
      if (
        notification.incidentId === incidentId &&
        notification.userId === userId &&
        notification.type === type
      ) {
        this.notifications.delete(id);
      }
    }
  }
}
