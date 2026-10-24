import { Link } from "react-router-dom";
import { IncidentPriorityBadge } from "./IncidentPriorityBadge";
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
  showAssigneeColumn?: boolean;
  showPriorityColumn?: boolean;
  selectable?: boolean;
  selectedIds?: Set<string>;
  onSelectionChange?: (ids: Set<string>) => void;
};

type Column =
  | { kind: "sort"; field: IncidentSortField; label: string }
  | { kind: "static"; key: string; label: string };

function sortIndicator(
  field: IncidentSortField,
  sortBy: IncidentSortField,
  sortDir: SortDirection,
): string | null {
  if (field !== sortBy) return null;
  return sortDir === "asc" ? "▲" : "▼";
}

export function IncidentsTable({
  incidents,
  sortBy,
  sortDir,
  onSort,
  showAssigneeColumn = false,
  showPriorityColumn = false,
  selectable = false,
  selectedIds = new Set(),
  onSelectionChange,
}: IncidentsTableProps) {
  const columns: Column[] = [
    { kind: "sort", field: "title", label: "Título" },
    { kind: "sort", field: "status", label: "Estado" },
    ...(showPriorityColumn
      ? [{ kind: "sort" as const, field: "priority" as const, label: "Prioridad" }]
      : []),
    { kind: "sort", field: "category", label: "Categoría" },
    ...(showAssigneeColumn
      ? [{ kind: "sort" as const, field: "assignee" as const, label: "Técnico asignado" }]
      : []),
    { kind: "sort", field: "createdAt", label: "Fecha creación" },
    { kind: "static", key: "address", label: "Dirección" },
  ];

  const sortableColumns = columns.filter(
    (column): column is Extract<Column, { kind: "sort" }> =>
      column.kind === "sort",
  );

  const allSelected =
    selectable &&
    incidents.length > 0 &&
    incidents.every((i) => selectedIds.has(i.id));

  function toggleAll() {
    if (!onSelectionChange) return;
    if (allSelected) {
      onSelectionChange(new Set());
    } else {
      onSelectionChange(new Set(incidents.map((i) => i.id)));
    }
  }

  function toggleOne(id: string) {
    if (!onSelectionChange) return;
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    onSelectionChange(next);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3 md:hidden">
        <div className="min-w-0 flex-1">
          <label
            htmlFor="incidents-sort-field"
            className="mb-1.5 block text-sm font-semibold text-[var(--ink)]"
          >
            Ordenar por
          </label>
          <select
            id="incidents-sort-field"
            value={sortBy}
            onChange={(event) =>
              onSort(event.target.value as IncidentSortField)
            }
            className="w-full rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
          >
            {sortableColumns.map((column) => (
              <option key={column.field} value={column.field}>
                {column.label}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => onSort(sortBy)}
          aria-label="Cambiar dirección de orden"
          className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm font-semibold text-[var(--ink)]"
        >
          {sortDir === "asc" ? "▲ Asc" : "▼ Desc"}
        </button>
        {selectable && (
          <label className="flex items-center gap-2 text-sm text-[var(--ink)]">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={toggleAll}
              aria-label="Seleccionar todas"
            />
            Todas
          </label>
        )}
      </div>

      <ul
        aria-label="Incidencias"
        className="flex flex-col gap-2 md:hidden"
      >
        {incidents.map((incident) => (
          <li
            key={incident.id}
            className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-3"
          >
            <div className="flex items-start gap-3">
              {selectable && (
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={selectedIds.has(incident.id)}
                  onChange={() => toggleOne(incident.id)}
                  aria-label={`Seleccionar ${incident.title}`}
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    to={`/incidents/${incident.id}`}
                    className="font-semibold text-[var(--accent)] hover:underline"
                  >
                    {incident.title}
                  </Link>
                  <div className="flex flex-wrap items-center gap-2">
                    {showPriorityColumn && incident.priority ? (
                      <IncidentPriorityBadge priority={incident.priority} />
                    ) : null}
                    <IncidentStatusBadge status={incident.status} />
                  </div>
                </div>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {incident.categoryName ?? "—"}
                  {showAssigneeColumn
                    ? ` · ${incident.assigneeName ?? "Sin asignar"}`
                    : null}
                </p>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {incident.address} · {formatDate(incident.createdAt)}
                </p>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-md border border-[var(--border)] md:block">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-[var(--border)] bg-[var(--surface-elevated)]">
            <tr>
              {selectable && (
                <th scope="col" className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    aria-label="Seleccionar todas"
                  />
                </th>
              )}
              {columns.map((column) => {
                if (column.kind !== "sort") {
                  return (
                    <th
                      key={column.key}
                      scope="col"
                      className="px-4 py-3 font-semibold text-[var(--ink)]"
                    >
                      {column.label}
                    </th>
                  );
                }

                const indicator = sortIndicator(column.field, sortBy, sortDir);

                return (
                  <th key={column.field} scope="col" className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => onSort(column.field)}
                      className="inline-flex items-center gap-1 text-left font-semibold text-[var(--ink)] hover:text-[var(--accent)]"
                    >
                      <span className="min-w-0">{column.label}</span>
                      {indicator ? (
                        <span
                          className="shrink-0 text-xs leading-none"
                          aria-hidden="true"
                        >
                          {indicator}
                        </span>
                      ) : null}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {incidents.map((incident) => (
              <tr
                key={incident.id}
                className="border-b border-[var(--border)] last:border-b-0"
              >
                {selectable && (
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(incident.id)}
                      onChange={() => toggleOne(incident.id)}
                      aria-label={`Seleccionar ${incident.title}`}
                    />
                  </td>
                )}
                <td className="px-4 py-3">
                  <Link
                    to={`/incidents/${incident.id}`}
                    className="font-semibold text-[var(--accent)] hover:underline"
                  >
                    {incident.title}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <IncidentStatusBadge status={incident.status} />
                </td>
                {showPriorityColumn && (
                  <td className="px-4 py-3">
                    {incident.priority ? (
                      <IncidentPriorityBadge priority={incident.priority} />
                    ) : (
                      "—"
                    )}
                  </td>
                )}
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
                <td className="px-4 py-3 text-[var(--muted)]">
                  {incident.address}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
