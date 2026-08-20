import type { Request, Response } from "express";
import { prisma } from "../../infrastructure/database/prisma.js";

export class HealthController {
  async check(_req: Request, res: Response): Promise<void> {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.status(200).json({
        status: "ok",
        database: "up",
      });
    } catch {
      res.status(503).json({
        status: "degraded",
        database: "down",
      });
    }
  }
}
