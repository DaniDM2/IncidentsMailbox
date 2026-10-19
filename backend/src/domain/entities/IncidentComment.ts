export type IncidentCommentKind = "GENERAL" | "RETURN";

export type IncidentComment = {
  id: string;
  incidentId: string;
  authorId: string;
  body: string;
  kind: IncidentCommentKind;
  createdAt: Date;
};

export type PublicIncidentComment = {
  id: string;
  incidentId: string;
  authorId: string;
  authorName: string;
  body: string;
  kind: IncidentCommentKind;
  createdAt: string;
};

export function toPublicIncidentComment(
  comment: IncidentComment,
  authorName: string,
): PublicIncidentComment {
  return {
    id: comment.id,
    incidentId: comment.incidentId,
    authorId: comment.authorId,
    authorName,
    body: comment.body,
    kind: comment.kind,
    createdAt: comment.createdAt.toISOString(),
  };
}
