import type { IncidentComment } from "../domain/entities/IncidentComment.js";
import type {
  CreateIncidentCommentInput,
  IncidentCommentRepository,
} from "../domain/repositories/IncidentCommentRepository.js";

export class InMemoryIncidentCommentRepository
  implements IncidentCommentRepository
{
  private comments = new Map<string, IncidentComment>();
  private seq = 0;

  async create(input: CreateIncidentCommentInput): Promise<IncidentComment> {
    this.seq += 1;
    const comment: IncidentComment = {
      id: `comment-${this.seq}`,
      incidentId: input.incidentId,
      authorId: input.authorId,
      body: input.body,
      kind: input.kind,
      createdAt: new Date(),
    };
    this.comments.set(comment.id, comment);
    return { ...comment };
  }

  async listByIncident(incidentId: string): Promise<IncidentComment[]> {
    return [...this.comments.values()]
      .filter((comment) => comment.incidentId === incidentId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((comment) => ({ ...comment }));
  }
}
