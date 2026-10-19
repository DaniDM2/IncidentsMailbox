import type { Notification as PrismaNotification } from "@prisma/client";
import type {
  Notification,
  NotificationType,
} from "../../domain/entities/Notification.js";
import type {
  CreateNotificationInput,
  NotificationRepository,
} from "../../domain/repositories/NotificationRepository.js";
import { prisma } from "./prisma.js";

function mapNotification(row: PrismaNotification): Notification {
  return {
    id: row.id,
    userId: row.userId,
    type: row.type as NotificationType,
    incidentId: row.incidentId,
    message: row.message,
    readAt: row.readAt,
    createdAt: row.createdAt,
  };
}

export class PrismaNotificationRepository implements NotificationRepository {
  async create(input: CreateNotificationInput): Promise<Notification> {
    const row = await prisma.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        incidentId: input.incidentId,
        message: input.message,
      },
    });
    return mapNotification(row);
  }

  async listByUser(userId: string): Promise<Notification[]> {
    const rows = await prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
    return rows.map(mapNotification);
  }

  async findById(id: string): Promise<Notification | null> {
    const row = await prisma.notification.findUnique({ where: { id } });
    return row ? mapNotification(row) : null;
  }

  async findLatestByType(type: NotificationType): Promise<Notification | null> {
    const row = await prisma.notification.findFirst({
      where: { type },
      orderBy: { createdAt: "desc" },
    });
    return row ? mapNotification(row) : null;
  }

  async markRead(id: string, readAt: Date): Promise<Notification> {
    const row = await prisma.notification.update({
      where: { id },
      data: { readAt },
    });
    return mapNotification(row);
  }

  async markAllRead(userId: string, readAt: Date): Promise<void> {
    await prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt },
    });
  }

  async deleteByIncidentAndUser(
    incidentId: string,
    userId: string,
    type: NotificationType,
  ): Promise<void> {
    await prisma.notification.deleteMany({
      where: { incidentId, userId, type },
    });
  }
}
