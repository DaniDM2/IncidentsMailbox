import type { IncidentStatus } from "../services/incidents";
import { statusBadgeClasses, statusLabels } from "../pages/incidentLabels";

type IncidentStatusBadgeProps = {
  status: IncidentStatus;
};

export function IncidentStatusBadge({ status }: IncidentStatusBadgeProps) {
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClasses[status]}`}
    >
      {statusLabels[status]}
    </span>
  );
}
