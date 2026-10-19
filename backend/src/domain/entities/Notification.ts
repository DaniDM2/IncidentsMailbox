export type NotificationType =
  | "INCIDENT_ASSIGNED"
  | "INCIDENT_RESOLVED"
  | "INCIDENT_CLOSED"
  | "RECLUSTER_SUGGESTED"
  | "INCIDENT_RETURNED";

export type Notification = {
  id: string;
  userId: string;
  type: NotificationType;
  incidentId: string;
  message: string;
  readAt: Date | null;
  createdAt: Date;
};

export type PublicNotification = {
  id: string;
  type: NotificationType;
  incidentId: string;
  message: string;
  readAt: string | null;
  createdAt: string;
};

export function toPublicNotification(
  notification: Notification,
): PublicNotification {
  return {
    id: notification.id,
    type: notification.type,
    incidentId: notification.incidentId,
    message: notification.message,
    readAt: notification.readAt?.toISOString() ?? null,
    createdAt: notification.createdAt.toISOString(),
  };
}
