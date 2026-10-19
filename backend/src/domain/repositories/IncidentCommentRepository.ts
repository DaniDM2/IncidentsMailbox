import type {
  IncidentComment,
  IncidentCommentKind,
} from "../entities/IncidentComment.js";

export type CreateIncidentCommentInput = {
  incidentId: string;
  authorId: string;
  body: string;
  kind: IncidentCommentKind;
};

export interface IncidentCommentRepository {
  create(input: CreateIncidentCommentInput): Promise<IncidentComment>;
  listByIncident(incidentId: string): Promise<IncidentComment[]>;
}
