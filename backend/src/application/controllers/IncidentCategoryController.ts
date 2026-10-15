import type { Response } from "express";
import type { Role } from "../../domain/entities/User.js";
import { IncidentCategoryService } from "../../domain/services/IncidentCategoryService.js";
import type { AuthenticatedRequest } from "../middleware/authMiddleware.js";

export class IncidentCategoryController {
  constructor(private readonly categories: IncidentCategoryService) {}

  async list(req: AuthenticatedRequest, res: Response): Promise<void> {
    const categories = await this.categories.list({
      userId: req.auth!.userId,
      role: req.auth!.role as Role,
    });
    res.status(200).json(categories);
  }
}
