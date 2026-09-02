import { Link } from "react-router-dom";
import { IncidentStatusBadge } from "./IncidentStatusBadge";
import type {
  IncidentSortField,
  PublicIncident,
  SortDirection,
} from "../services/incidents";
import { formatDate } from "../pages/incidentLabels";

type IncidentsTableProps = {
  incidents: PublicIncident[];
  sortBy: IncidentSortField;
  sortDir: SortDirection;
  onSort: (field: IncidentSortField) => void;
  linkState?: { from?: "home" };
  showAssigneeColumn?: boolean;
};

const baseSortableColumns: Array<{
  field: IncidentSortField;
  label: string;
}> = [
  { field: "title", label: "Título" },
  { field: "status", label: "Estado" },
  { field: "category", label: "Categoría" },
  { field: "createdAt", label: "Fecha creación" },
];

const assigneeColumn = { field: "assignee" as const, label: "Técnico asignado" };

function sortIndicator(
  field: IncidentSortField,
  sortBy: IncidentSortField,
  sortDir: SortDirection,
): string {
  if (field !== sortBy) return "";
  return sortDir === "asc" ? " ▲" : " ▼";
}

export function IncidentsTable({
  incidents,
  sortBy,
  sortDir,
  onSort,
  linkState,
  showAssigneeColumn = false,
}: IncidentsTableProps) {
  const sortableColumns = showAssigneeColumn
    ? [...baseSortableColumns.slice(0, 3), assigneeColumn, ...baseSortableColumns.slice(3)]
    : baseSortableColumns;

  return (
    <div className="overflow-x-auto rounded-md border border-[var(--border)]">
      <table className="min-w-full text-left text-sm">
        <thead className="border-b border-[var(--border)] bg-[var(--surface-elevated)]">
          <tr>
            {sortableColumns.map((column) => (
              <th key={column.field} scope="col" className="px-4 py-3">
                <button
                  type="button"
                  onClick={() => onSort(column.field)}
                  className="font-semibold text-[var(--ink)] hover:text-[var(--accent)]"
                >
                  {column.label}
                  {sortIndicator(column.field, sortBy, sortDir)}
                </button>
              </th>
            ))}
            <th scope="col" className="px-4 py-3 font-semibold text-[var(--ink)]">
              Dirección
            </th>
          </tr>
        </thead>
        <tbody>
          {incidents.map((incident) => (
            <tr
              key={incident.id}
              className="border-b border-[var(--border)] last:border-b-0"
            >
              <td className="px-4 py-3">
                <Link
                  to={`/incidents/${incident.id}`}
                  state={linkState}
                  className="font-semibold text-[var(--accent)] hover:underline"
                >
                  {incident.title}
                </Link>
              </td>
              <td className="px-4 py-3">
                <IncidentStatusBadge status={incident.status} />
              </td>
              <td className="px-4 py-3 text-[var(--muted)]">
                {incident.categoryName ?? "—"}
              </td>
              {showAssigneeColumn && (
                <td className="px-4 py-3 text-[var(--muted)]">
                  {incident.assigneeName ?? "—"}
                </td>
              )}
              <td className="px-4 py-3 text-[var(--muted)]">
                {formatDate(incident.createdAt)}
              </td>
              <td className="px-4 py-3 text-[var(--muted)]">{incident.address}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
