import type { IncidentPriority } from "../services/incidents";
import { priorityBadgeClasses, priorityLabels } from "../pages/incidentLabels";

type IncidentPriorityBadgeProps = {
  priority: IncidentPriority;
};

export function IncidentPriorityBadge({ priority }: IncidentPriorityBadgeProps) {
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${priorityBadgeClasses[priority]}`}
    >
      {priorityLabels[priority]}
    </span>
  );
}
