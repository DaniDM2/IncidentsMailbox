import { apiBase } from "./apiBase";

export type IncidentCommentKind = "GENERAL" | "RETURN";

export type PublicIncidentComment = {
  id: string;
  incidentId: string;
  authorId: string;
  authorName: string;
  body: string;
  kind: IncidentCommentKind;
  createdAt: string;
};

async function parseError(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as {
    error?: string;
  } | null;
  return body?.error ?? `Request failed (${response.status})`;
}

export async function listIncidentComments(
  incidentId: string,
): Promise<PublicIncidentComment[]> {
  const response = await fetch(`${apiBase}/incidents/${incidentId}/comments`, {
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<PublicIncidentComment[]>;
}

export async function createIncidentComment(
  incidentId: string,
  body: string,
): Promise<PublicIncidentComment> {
  const response = await fetch(`${apiBase}/incidents/${incidentId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ body }),
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<PublicIncidentComment>;
}
