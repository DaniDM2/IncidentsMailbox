import type { Notification, NotificationType } from "../entities/Notification.js";

export type CreateNotificationInput = {
  userId: string;
  type: NotificationType;
  incidentId: string;
  message: string;
};

export interface NotificationRepository {
  create(input: CreateNotificationInput): Promise<Notification>;
  listByUser(userId: string): Promise<Notification[]>;
  findById(id: string): Promise<Notification | null>;
  findLatestByType(type: NotificationType): Promise<Notification | null>;
  markRead(id: string, readAt: Date): Promise<Notification>;
  markAllRead(userId: string, readAt: Date): Promise<void>;
  deleteByIncidentAndUser(
    incidentId: string,
    userId: string,
    type: NotificationType,
  ): Promise<void>;
}
