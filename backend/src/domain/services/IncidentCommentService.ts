import {
  toPublicIncidentComment,
  type PublicIncidentComment,
} from "../entities/IncidentComment.js";
import { isStaff, type Role } from "../entities/User.js";
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../errors.js";
import type { IncidentCommentRepository } from "../repositories/IncidentCommentRepository.js";
import type { IncidentRepository } from "../repositories/IncidentRepository.js";
import type { UserRepository } from "../repositories/UserRepository.js";

const MAX_COMMENT_BODY_LENGTH = 1000;

export type CommentActor = {
  userId: string;
  role: Role;
};

export class IncidentCommentService {
  constructor(
    private readonly comments: IncidentCommentRepository,
    private readonly incidents: IncidentRepository,
    private readonly users: UserRepository,
  ) {}

  async list(
    actor: CommentActor,
    incidentId: string,
  ): Promise<PublicIncidentComment[]> {
    this.assertStaff(actor);
    await this.requireIncident(incidentId);

    const rows = await this.comments.listByIncident(incidentId);
    return this.toPublicList(rows);
  }

  async add(
    actor: CommentActor,
    incidentId: string,
    body: string,
  ): Promise<PublicIncidentComment> {
    this.assertStaff(actor);
    const incident = await this.requireIncident(incidentId);
    if (incident.status === "CLOSED") {
      throw new ValidationError("Cannot comment on closed incidents");
    }

    const trimmed = this.assertValidBody(body);
    const comment = await this.comments.create({
      incidentId,
      authorId: actor.userId,
      body: trimmed,
      kind: "GENERAL",
    });

    const author = await this.users.findById(actor.userId);
    return toPublicIncidentComment(comment, author?.name ?? "Usuario");
  }

  private assertStaff(actor: CommentActor): void {
    if (!isStaff(actor.role)) {
      throw new ForbiddenError("Only staff can access incident comments");
    }
  }

  private async requireIncident(incidentId: string) {
    const incident = await this.incidents.findById(incidentId);
    if (!incident) {
      throw new NotFoundError("Incident not found");
    }
    return incident;
  }

  private assertValidBody(body: string): string {
    const trimmed = body.trim();
    if (!trimmed) {
      throw new ValidationError("Comment body is required");
    }
    if (trimmed.length > MAX_COMMENT_BODY_LENGTH) {
      throw new ValidationError(
        `Comment body must be at most ${MAX_COMMENT_BODY_LENGTH} characters`,
      );
    }
    return trimmed;
  }

  private async toPublicList(
    rows: Awaited<ReturnType<IncidentCommentRepository["listByIncident"]>>,
  ): Promise<PublicIncidentComment[]> {
    const authorIds = [...new Set(rows.map((row) => row.authorId))];
    const names = new Map<string, string>();
    for (const authorId of authorIds) {
      const user = await this.users.findById(authorId);
      names.set(authorId, user?.name ?? "Usuario");
    }
    return rows.map((row) =>
      toPublicIncidentComment(row, names.get(row.authorId) ?? "Usuario"),
    );
  }
}
