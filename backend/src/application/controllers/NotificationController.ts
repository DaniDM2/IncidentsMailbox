import type { Response } from "express";
import type { Role } from "../../domain/entities/User.js";
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../../domain/errors.js";
import { NotificationService } from "../../domain/services/NotificationService.js";
import type { AuthenticatedRequest } from "../middleware/authMiddleware.js";

function actorFrom(req: AuthenticatedRequest) {
  return {
    userId: req.auth!.userId,
    role: req.auth!.role as Role,
  };
}

export class NotificationController {
  constructor(private readonly notifications: NotificationService) {}

  async list(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const items = await this.notifications.list({
        userId: actorFrom(req).userId,
      });
      res.status(200).json(items);
    } catch (error) {
      this.handleError(error, res);
    }
  }

  async markRead(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = typeof req.params.id === "string" ? req.params.id : "";
    if (!id) {
      res.status(400).json({ error: "Notification id is required" });
      return;
    }

    try {
      const notification = await this.notifications.markRead(
        { userId: actorFrom(req).userId },
        id,
      );
      res.status(200).json(notification);
    } catch (error) {
      this.handleError(error, res);
    }
  }

  async markAllRead(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      await this.notifications.markAllRead({
        userId: actorFrom(req).userId,
      });
      res.status(204).send();
    } catch (error) {
      this.handleError(error, res);
    }
  }

  private handleError(error: unknown, res: Response): void {
    if (error instanceof ValidationError) {
      res.status(400).json({ error: error.message });
      return;
    }
    if (error instanceof NotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    if (error instanceof ForbiddenError) {
      res.status(403).json({ error: error.message });
      return;
    }
    throw error;
  }
}
