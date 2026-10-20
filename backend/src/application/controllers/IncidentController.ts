import type { Response } from "express";
import type {
  IncidentPriority,
  IncidentStatus,
} from "../../domain/entities/Incident.js";
import type { Role } from "../../domain/entities/User.js";
import {
  ForbiddenError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from "../../domain/errors.js";
import { IncidentCommentService } from "../../domain/services/IncidentCommentService.js";
import { IncidentService } from "../../domain/services/IncidentService.js";
import type { ListIncidentsOptions } from "../../domain/repositories/IncidentRepository.js";
import type { AuthenticatedRequest } from "../middleware/authMiddleware.js";

type FileRequest = AuthenticatedRequest & {
  file?: Express.Multer.File;
};

const STATUSES: readonly IncidentStatus[] = [
  "OPEN",
  "IN_PROGRESS",
  "RESOLVED",
  "CLOSED",
];

const PRIORITIES: readonly IncidentPriority[] = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
];

function parseStatus(value: unknown): IncidentStatus | undefined {
  if (typeof value !== "string") return undefined;
  return STATUSES.includes(value as IncidentStatus)
    ? (value as IncidentStatus)
    : undefined;
}

function parsePriority(value: unknown): IncidentPriority | undefined {
  if (typeof value !== "string") return undefined;
  return PRIORITIES.includes(value as IncidentPriority)
    ? (value as IncidentPriority)
    : undefined;
}

function actorFrom(req: AuthenticatedRequest) {
  return {
    userId: req.auth!.userId,
    role: req.auth!.role as Role,
  };
}

export class IncidentController {
  constructor(
    private readonly incidents: IncidentService,
    private readonly comments: IncidentCommentService,
  ) {}

  async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    const title =
      typeof req.body?.title === "string" ? req.body.title : undefined;
    const description =
      typeof req.body?.description === "string"
        ? req.body.description
        : undefined;
    const address =
      typeof req.body?.address === "string" ? req.body.address : undefined;

    if (!title || !description || !address) {
      res
        .status(400)
        .json({ error: "Title, description and address are required" });
      return;
    }

    const latitude =
      typeof req.body?.latitude === "number" ? req.body.latitude : null;
    const longitude =
      typeof req.body?.longitude === "number" ? req.body.longitude : null;
    const reporterId =
      typeof req.body?.reporterId === "string" ? req.body.reporterId : undefined;
    const assigneeId =
      typeof req.body?.assigneeId === "string" ? req.body.assigneeId : null;
    const categoryId =
      typeof req.body?.categoryId === "string" ? req.body.categoryId : undefined;
    const priority = parsePriority(req.body?.priority);
    if (req.body?.priority !== undefined && priority === undefined) {
      res.status(400).json({ error: "Invalid priority" });
      return;
    }

    try {
      const incident = await this.incidents.create(actorFrom(req), {
        title,
        description,
        address,
        latitude,
        longitude,
        reporterId,
        assigneeId,
        categoryId,
        ...(priority !== undefined ? { priority } : {}),
      });
      res.status(201).json(incident);
    } catch (error) {
      this.handleError(error, res);
    }
  }

  async classifyBulk(req: AuthenticatedRequest, res: Response): Promise<void> {
    const allUnclassified = req.body?.allUnclassified === true;
    const incidentIds = req.body?.incidentIds;
    const hasIncidentIds = Array.isArray(incidentIds);

    if (allUnclassified && hasIncidentIds) {
      res.status(400).json({
        error: "Provide either incidentIds or allUnclassified, not both",
      });
      return;
    }

    if (allUnclassified) {
      try {
        const result = await this.incidents.classifyBulk(actorFrom(req), {
          allUnclassified: true,
        });
        res.status(200).json(result);
      } catch (error) {
        if (error instanceof ServiceUnavailableError) {
          res.status(503).json({ error: error.message });
          return;
        }
        this.handleError(error, res);
      }
      return;
    }

    if (
      !hasIncidentIds ||
      incidentIds.length === 0 ||
      !incidentIds.every((id: unknown) => typeof id === "string")
    ) {
      res.status(400).json({
        error:
          "incidentIds must be a non-empty array of strings, or set allUnclassified to true",
      });
      return;
    }

    if (incidentIds.length > 50) {
      res
        .status(400)
        .json({ error: "Cannot classify more than 50 incidents at once" });
      return;
    }

    try {
      const result = await this.incidents.classifyBulk(actorFrom(req), {
        incidentIds: incidentIds as string[],
      });
      res.status(200).json(result);
    } catch (error) {
      if (error instanceof ServiceUnavailableError) {
        res.status(503).json({ error: error.message });
        return;
      }
      this.handleError(error, res);
    }
  }

  async list(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const options = this.parseListOptions(req);
      const incidents = await this.incidents.list(actorFrom(req), options);
      res.status(200).json(incidents);
    } catch (error) {
      this.handleError(error, res);
    }
  }

  private parseListOptions(req: AuthenticatedRequest): ListIncidentsOptions {
    const categoryId =
      typeof req.query?.categoryId === "string"
        ? req.query.categoryId
        : undefined;
    const assigneeId =
      typeof req.query?.assigneeId === "string"
        ? req.query.assigneeId
        : undefined;
    const search =
      typeof req.query?.search === "string" ? req.query.search : undefined;
    const status = parseStatus(req.query?.status);
    if (req.query?.status !== undefined && status === undefined) {
      throw new ValidationError("Invalid status");
    }
    const priority = parsePriority(req.query?.priority);
    if (req.query?.priority !== undefined && priority === undefined) {
      throw new ValidationError("Invalid priority");
    }

    const page = this.parsePositiveInt(req.query?.page, "page");
    const pageSize = this.parsePositiveInt(req.query?.pageSize, "pageSize");
    const sortBy = this.parseSortBy(req.query?.sortBy);
    const sortDir = this.parseSortDir(req.query?.sortDir);

    if (pageSize !== undefined && (pageSize < 1 || pageSize > 100)) {
      throw new ValidationError("pageSize must be between 1 and 100");
    }

    return {
      categoryId,
      assigneeId,
      search,
      ...(status !== undefined ? { status } : {}),
      ...(priority !== undefined ? { priority } : {}),
      ...(page !== undefined ? { page } : {}),
      ...(pageSize !== undefined ? { pageSize } : {}),
      ...(sortBy !== undefined ? { sortBy } : {}),
      ...(sortDir !== undefined ? { sortDir } : {}),
    };
  }

  private parsePositiveInt(value: unknown, field: string): number | undefined {
    if (value === undefined) return undefined;
    const raw = Array.isArray(value) ? value[0] : value;
    if (typeof raw !== "string" || !/^\d+$/.test(raw)) {
      throw new ValidationError(`Invalid ${field}`);
    }
    const parsed = Number.parseInt(raw, 10);
    if (parsed < 1) {
      throw new ValidationError(`Invalid ${field}`);
    }
    return parsed;
  }

  private parseSortBy(
    value: unknown,
  ):
    | "title"
    | "status"
    | "createdAt"
    | "category"
    | "assignee"
    | "priority"
    | undefined {
    if (value === undefined) return undefined;
    const raw = Array.isArray(value) ? value[0] : value;
    if (
      raw === "title" ||
      raw === "status" ||
      raw === "createdAt" ||
      raw === "category" ||
      raw === "assignee" ||
      raw === "priority"
    ) {
      return raw;
    }
    throw new ValidationError("Invalid sortBy");
  }

  private parseSortDir(value: unknown): "asc" | "desc" | undefined {
    if (value === undefined) return undefined;
    const raw = Array.isArray(value) ? value[0] : value;
    if (raw === "asc" || raw === "desc") {
      return raw;
    }
    throw new ValidationError("Invalid sortDir");
  }

  async listAssignees(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const assignees = await this.incidents.listAssignees(actorFrom(req));
      res.status(200).json(assignees);
    } catch (error) {
      this.handleError(error, res);
    }
  }

  async getById(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = typeof req.params.id === "string" ? req.params.id : "";
    if (!id) {
      res.status(400).json({ error: "Incident id is required" });
      return;
    }

    try {
      const incident = await this.incidents.getById(actorFrom(req), id);
      res.status(200).json(incident);
    } catch (error) {
      this.handleError(error, res);
    }
  }

  async update(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = typeof req.params.id === "string" ? req.params.id : "";
    if (!id) {
      res.status(400).json({ error: "Incident id is required" });
      return;
    }

    const data: {
      title?: string;
      description?: string;
      address?: string;
      latitude?: number | null;
      longitude?: number | null;
      status?: IncidentStatus;
      priority?: IncidentPriority;
      categoryId?: string | null;
      assigneeId?: string | null;
      closeCluster?: boolean;
      returnComment?: string;
    } = {};

    if (typeof req.body?.title === "string") data.title = req.body.title;
    if (typeof req.body?.description === "string") {
      data.description = req.body.description;
    }
    if (typeof req.body?.address === "string") data.address = req.body.address;
    if (req.body?.latitude === null) data.latitude = null;
    if (typeof req.body?.latitude === "number") data.latitude = req.body.latitude;
    if (req.body?.longitude === null) data.longitude = null;
    if (typeof req.body?.longitude === "number") {
      data.longitude = req.body.longitude;
    }
    if (req.body?.assigneeId === null) data.assigneeId = null;
    if (typeof req.body?.assigneeId === "string") {
      data.assigneeId = req.body.assigneeId;
    }
    if (req.body?.categoryId === null) data.categoryId = null;
    if (typeof req.body?.categoryId === "string") {
      data.categoryId = req.body.categoryId;
    }
    if (req.body?.status !== undefined) {
      const status = parseStatus(req.body.status);
      if (!status) {
        res.status(400).json({ error: "Invalid status" });
        return;
      }
      data.status = status;
    }
    if (req.body?.priority !== undefined) {
      const priority = parsePriority(req.body.priority);
      if (!priority) {
        res.status(400).json({ error: "Invalid priority" });
        return;
      }
      data.priority = priority;
    }
    if (typeof req.body?.closeCluster === "boolean") {
      data.closeCluster = req.body.closeCluster;
    }
    if (typeof req.body?.returnComment === "string") {
      data.returnComment = req.body.returnComment;
    }

    try {
      const incident = await this.incidents.update(actorFrom(req), id, data);
      res.status(200).json(incident);
    } catch (error) {
      this.handleError(error, res);
    }
  }

  async listComments(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = typeof req.params.id === "string" ? req.params.id : "";
    if (!id) {
      res.status(400).json({ error: "Incident id is required" });
      return;
    }

    try {
      const comments = await this.comments.list(actorFrom(req), id);
      res.status(200).json(comments);
    } catch (error) {
      this.handleError(error, res);
    }
  }

  async addComment(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = typeof req.params.id === "string" ? req.params.id : "";
    if (!id) {
      res.status(400).json({ error: "Incident id is required" });
      return;
    }

    const body =
      typeof req.body?.body === "string" ? req.body.body : undefined;
    if (body === undefined) {
      res.status(400).json({ error: "Comment body is required" });
      return;
    }

    try {
      const comment = await this.comments.add(actorFrom(req), id, body);
      res.status(201).json(comment);
    } catch (error) {
      this.handleError(error, res);
    }
  }

  async remove(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = typeof req.params.id === "string" ? req.params.id : "";
    if (!id) {
      res.status(400).json({ error: "Incident id is required" });
      return;
    }

    try {
      await this.incidents.delete(actorFrom(req), id);
      res.status(204).send();
    } catch (error) {
      this.handleError(error, res);
    }
  }

  async uploadAttachment(req: FileRequest, res: Response): Promise<void> {
    const incidentId =
      typeof req.params.id === "string" ? req.params.id : "";
    if (!incidentId) {
      res.status(400).json({ error: "Incident id is required" });
      return;
    }

    const file = req.file;
    if (!file) {
      res.status(400).json({ error: "File is required" });
      return;
    }

    try {
      const attachment = await this.incidents.addAttachment(
        actorFrom(req),
        incidentId,
        {
          fileName: file.originalname,
          mimeType: file.mimetype,
          sizeBytes: file.size,
          content: file.buffer,
        },
      );
      res.status(201).json(attachment);
    } catch (error) {
      this.handleError(error, res);
    }
  }

  async downloadAttachment(
    req: AuthenticatedRequest,
    res: Response,
  ): Promise<void> {
    const incidentId =
      typeof req.params.id === "string" ? req.params.id : "";
    const attachmentId =
      typeof req.params.attachmentId === "string"
        ? req.params.attachmentId
        : "";
    if (!incidentId || !attachmentId) {
      res.status(400).json({ error: "Incident and attachment ids are required" });
      return;
    }

    try {
      const attachment = await this.incidents.getAttachmentContent(
        actorFrom(req),
        incidentId,
        attachmentId,
      );
      res
        .status(200)
        .type(attachment.mimeType)
        .set(
          "Content-Disposition",
          `inline; filename="${attachment.fileName.replace(/"/g, "")}"`,
        )
        .send(attachment.content);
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
