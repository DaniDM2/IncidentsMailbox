import type { Request, Response } from "express";
import type { AuthenticatedRequest } from "../middleware/authMiddleware.js";
import { IncidentClusterService } from "../../domain/services/IncidentClusterService.js";
import {
  ForbiddenError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from "../../domain/errors.js";

export class ClusterController {
  constructor(private readonly clusters: IncidentClusterService) {}

  async list(req: Request, res: Response): Promise<void> {
    try {
      const authReq = req as AuthenticatedRequest;
      const items = await this.clusters.list({
        userId: authReq.auth!.userId,
        role: authReq.auth!.role,
      });
      res.status(200).json({ items });
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async recluster(req: Request, res: Response): Promise<void> {
    try {
      const authReq = req as AuthenticatedRequest;
      const body = req.body as { incidentIds?: unknown };
      let incidentIds: string[] | undefined;
      if (body.incidentIds !== undefined) {
        if (
          !Array.isArray(body.incidentIds) ||
          body.incidentIds.some((id) => typeof id !== "string")
        ) {
          res.status(400).json({ error: "incidentIds must be an array of strings" });
          return;
        }
        incidentIds = body.incidentIds;
      }

      const job = await this.clusters.enqueueRecluster(
        {
          userId: authReq.auth!.userId,
          role: authReq.auth!.role,
        },
        incidentIds,
      );
      res.status(202).json(job);
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async getJob(req: Request, res: Response): Promise<void> {
    try {
      const authReq = req as AuthenticatedRequest;
      const id = typeof req.params.id === "string" ? req.params.id : "";
      const job = await this.clusters.getJob(
        {
          userId: authReq.auth!.userId,
          role: authReq.auth!.role,
        },
        id,
      );
      res.status(200).json(job);
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async addMember(req: Request, res: Response): Promise<void> {
    try {
      const authReq = req as AuthenticatedRequest;
      const body = req.body as { incidentId?: unknown };
      if (typeof body.incidentId !== "string" || !body.incidentId.trim()) {
        res.status(400).json({ error: "incidentId is required" });
        return;
      }

      const id = typeof req.params.id === "string" ? req.params.id : "";
      const cluster = await this.clusters.addMember(
        {
          userId: authReq.auth!.userId,
          role: authReq.auth!.role,
        },
        id,
        body.incidentId,
      );
      res.status(200).json(cluster);
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async removeMember(req: Request, res: Response): Promise<void> {
    try {
      const authReq = req as AuthenticatedRequest;
      const id = typeof req.params.id === "string" ? req.params.id : "";
      const incidentId =
        typeof req.params.incidentId === "string" ? req.params.incidentId : "";
      const cluster = await this.clusters.removeMember(
        {
          userId: authReq.auth!.userId,
          role: authReq.auth!.role,
        },
        id,
        incidentId,
      );
      res.status(200).json(cluster);
    } catch (error) {
      this.handleError(res, error);
    }
  }

  private handleError(res: Response, error: unknown): void {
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
    if (error instanceof ServiceUnavailableError) {
      res.status(503).json({ error: error.message });
      return;
    }
    throw error;
  }
}
