import type { PublicIncidentAttachment } from "./IncidentAttachment.js";

export type IncidentStatus =
  | "OPEN"
  | "IN_PROGRESS"
  | "RESOLVED"
  | "CLOSED";

export type Incident = {
  id: string;
  title: string;
  description: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  status: IncidentStatus;
  categoryId: string | null;
  reporterId: string;
  assigneeId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type PublicIncident = {
  id: string;
  title: string;
  description: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  status: IncidentStatus;
  categoryId: string | null;
  categoryName: string | null;
  reporterId: string;
  assigneeId: string | null;
  assigneeName: string | null;
  attachments: PublicIncidentAttachment[];
  createdAt: string;
  updatedAt: string;
};

export function toPublicIncident(
  incident: Incident,
  attachments: PublicIncidentAttachment[],
  categoryName: string | null = null,
  assigneeName: string | null = null,
): PublicIncident {
  return {
    id: incident.id,
    title: incident.title,
    description: incident.description,
    address: incident.address,
    latitude: incident.latitude,
    longitude: incident.longitude,
    status: incident.status,
    categoryId: incident.categoryId,
    categoryName,
    reporterId: incident.reporterId,
    assigneeId: incident.assigneeId,
    assigneeName,
    attachments,
    createdAt: incident.createdAt.toISOString(),
    updatedAt: incident.updatedAt.toISOString(),
  };
}
