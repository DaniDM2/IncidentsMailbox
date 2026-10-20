import type { Role } from "./auth";
import { apiBase } from "./apiBase";

export type IncidentStatus =
  | "OPEN"
  | "IN_PROGRESS"
  | "RESOLVED"
  | "CLOSED";

export type IncidentPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export function isIncidentReturnTransition(
  from: IncidentStatus,
  to: IncidentStatus,
): boolean {
  return (
    (from === "RESOLVED" && (to === "IN_PROGRESS" || to === "OPEN")) ||
    (from === "CLOSED" && to === "IN_PROGRESS")
  );
}

export type PublicIncidentAttachment = {
  id: string;
  fileName: string;
  mimeType: string;
  url: string;
};

export type PublicIncident = {
  id: string;
  title: string;
  description: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  status: IncidentStatus;
  priority?: IncidentPriority;
  categoryId: string | null;
  categoryName: string | null;
  reporterId: string;
  assigneeId: string | null;
  assigneeName: string | null;
  attachments: PublicIncidentAttachment[];
  createdAt: string;
  updatedAt: string;
};

export type IncidentSortField =
  | "title"
  | "status"
  | "createdAt"
  | "category"
  | "assignee"
  | "priority";
export type SortDirection = "asc" | "desc";

export type ListIncidentsParams = {
  page?: number;
  pageSize?: number;
  sortBy?: IncidentSortField;
  sortDir?: SortDirection;
  search?: string;
  categoryId?: string;
  assigneeId?: string;
  status?: IncidentStatus;
  priority?: IncidentPriority;
};

export type PaginatedIncidents = {
  items: PublicIncident[];
  total: number;
  page: number;
  pageSize: number;
};

export type AssigneeUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
};
async function parseError(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as {
    error?: string;
  } | null;
  return body?.error ?? `Request failed (${response.status})`;
}

export async function listIncidents(
  params: ListIncidentsParams = {},
): Promise<PaginatedIncidents> {
  const query = new URLSearchParams();
  if (params.page !== undefined) query.set("page", String(params.page));
  if (params.pageSize !== undefined) {
    query.set("pageSize", String(params.pageSize));
  }
  if (params.sortBy) query.set("sortBy", params.sortBy);
  if (params.sortDir) query.set("sortDir", params.sortDir);
  if (params.search) query.set("search", params.search);
  if (params.categoryId) query.set("categoryId", params.categoryId);
  if (params.assigneeId) query.set("assigneeId", params.assigneeId);
  if (params.status) query.set("status", params.status);
  if (params.priority) query.set("priority", params.priority);

  const suffix = query.size > 0 ? `?${query.toString()}` : "";
  const response = await fetch(`${apiBase}/incidents${suffix}`, {
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<PaginatedIncidents>;
}

export async function getIncident(id: string): Promise<PublicIncident> {
  const response = await fetch(`${apiBase}/incidents/${id}`, {
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<PublicIncident>;
}

export async function createIncident(input: {
  title: string;
  description: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  reporterId?: string;
  assigneeId?: string | null;
}): Promise<PublicIncident> {
  const response = await fetch(`${apiBase}/incidents`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<PublicIncident>;
}

export async function updateIncident(
  id: string,
  input: {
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
  },
): Promise<PublicIncident> {
  const response = await fetch(`${apiBase}/incidents/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<PublicIncident>;
}

export async function deleteIncident(id: string): Promise<void> {
  const response = await fetch(`${apiBase}/incidents/${id}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
}

export async function listAssignees(): Promise<AssigneeUser[]> {
  const response = await fetch(`${apiBase}/incidents/assignees`, {
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<AssigneeUser[]>;
}

export type ClassifyResult = {
  classified: number;
  failed: number;
  skipped: number;
  results: Array<{
    id: string;
    categoryId: string | null;
    priority: IncidentPriority | null;
    status: "classified" | "failed" | "skipped";
  }>;
};

export type ClassifyIncidentsInput =
  | { incidentIds: string[] }
  | { allUnclassified: true };

export async function classifyIncidents(
  input: ClassifyIncidentsInput,
): Promise<ClassifyResult> {
  const response = await fetch(`${apiBase}/incidents/classify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<ClassifyResult>;
}

export async function uploadIncidentAttachment(
  incidentId: string,
  file: File,
): Promise<PublicIncidentAttachment> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${apiBase}/incidents/${incidentId}/attachments`, {
    method: "POST",
    credentials: "include",
    body: formData,
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<PublicIncidentAttachment>;
}
