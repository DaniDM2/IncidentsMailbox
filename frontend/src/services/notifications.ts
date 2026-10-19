import { apiBase } from "./apiBase";

export type NotificationType =
  | "INCIDENT_ASSIGNED"
  | "INCIDENT_RESOLVED"
  | "INCIDENT_CLOSED"
  | "RECLUSTER_SUGGESTED"
  | "INCIDENT_RETURNED";

export type PublicNotification = {
  id: string;
  type: NotificationType;
  incidentId: string;
  message: string;
  readAt: string | null;
  createdAt: string;
};

async function parseError(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as {
    error?: string;
  } | null;
  return body?.error ?? `Request failed (${response.status})`;
}

export async function listNotifications(): Promise<PublicNotification[]> {
  const response = await fetch(`${apiBase}/notifications`, {
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<PublicNotification[]>;
}

export async function markNotificationRead(
  id: string,
): Promise<PublicNotification> {
  const response = await fetch(`${apiBase}/notifications/${id}/read`, {
    method: "PATCH",
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<PublicNotification>;
}

export async function markAllNotificationsRead(): Promise<void> {
  const response = await fetch(`${apiBase}/notifications/read-all`, {
    method: "PATCH",
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
}
