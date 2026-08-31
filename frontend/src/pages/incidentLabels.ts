import type { IncidentStatus } from "../services/incidents";

export const statusLabels: Record<IncidentStatus, string> = {  OPEN: "Abierta",
  IN_PROGRESS: "En progreso",
  RESOLVED: "Resuelta",
  CLOSED: "Cerrada",
};

export const STATUSES: IncidentStatus[] = [
  "OPEN",
  "IN_PROGRESS",
  "RESOLVED",
  "CLOSED",
];

export const statusBadgeClasses: Record<IncidentStatus, string> = {
  OPEN: "bg-[var(--status-open-bg)] text-[var(--status-open-fg)]",
  IN_PROGRESS:
    "bg-[var(--status-in-progress-bg)] text-[var(--status-in-progress-fg)]",
  RESOLVED: "bg-[var(--status-resolved-bg)] text-[var(--status-resolved-fg)]",
  CLOSED: "bg-[var(--status-closed-bg)] text-[var(--status-closed-fg)]",
};

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("es-ES", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export function isOpenIncident(status: IncidentStatus): boolean {
  return status === "OPEN" || status === "IN_PROGRESS";
}

export function isAssignedToUser(
  incident: { assigneeId: string | null },
  userId: string,
): boolean {
  return incident.assigneeId === userId;
}

export function technicianStatusOptions(
  assigneeId: string | null,
  technicianId: string,
  current: IncidentStatus,
): IncidentStatus[] {
  if (assigneeId !== technicianId) return [];
  if (current === "RESOLVED" || current === "CLOSED") return [current];
  if (current === "IN_PROGRESS") return [current, "RESOLVED"];
  return [current];
}
