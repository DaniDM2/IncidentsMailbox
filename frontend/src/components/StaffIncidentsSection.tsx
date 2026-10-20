import { useCallback, useEffect, useState } from "react";
import { IncidentsTable } from "./IncidentsTable";
import { Pagination } from "./Pagination";
import { hasElevatedPrivileges, type AuthUser } from "../services/auth";
import {
  classifyIncidents,
  listAssignees,
  listIncidents,
  type AssigneeUser,
  type IncidentPriority,
  type IncidentSortField,
  type IncidentStatus,
  type PaginatedIncidents,
  type SortDirection,
} from "../services/incidents";
import {
  listCategories,
  type IncidentCategory,
} from "../services/categories";
import {
  PRIORITIES,
  priorityLabels,
  STATUSES,
  statusLabels,
} from "../pages/incidentLabels";

type StaffIncidentsSectionProps = {
  user: AuthUser;
};

const DEFAULT_PAGE_SIZE = 10;

export function StaffIncidentsSection({ user }: StaffIncidentsSectionProps) {
  const [result, setResult] = useState<PaginatedIncidents | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<IncidentSortField>("createdAt");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<IncidentStatus | "">("");
  const [priorityFilter, setPriorityFilter] = useState<IncidentPriority | "">(
    "",
  );
  const [assignees, setAssignees] = useState<AssigneeUser[]>([]);
  const [categories, setCategories] = useState<IncidentCategory[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [classifying, setClassifying] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const isAdmin = hasElevatedPrivileges(user.role);
  const canSeePriority = user.role !== "CITIZEN";
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
    setSelectedIds(new Set());
  }, [
    debouncedSearch,
    assigneeFilter,
    categoryFilter,
    statusFilter,
    priorityFilter,
  ]);

  useEffect(() => {
    setSelectedIds(new Set());
  }, [page, sortBy, sortDir]);

  useEffect(() => {
    if (!isAdmin) return;

    let cancelled = false;

    void listAssignees()
      .then((data) => {
        if (!cancelled) setAssignees(data);
      })
      .catch(() => {
        if (!cancelled) setAssignees([]);
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  useEffect(() => {
    let cancelled = false;

    void listCategories()
      .then((data) => {
        if (!cancelled) setCategories(data);
      })
      .catch(() => {
        if (!cancelled) setCategories([]);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    void listIncidents({
      page,
      pageSize: DEFAULT_PAGE_SIZE,
      sortBy,
      sortDir,
      search: debouncedSearch || undefined,
      assigneeId: assigneeFilter || undefined,
      categoryId: categoryFilter || undefined,
      status: statusFilter || undefined,
      priority: canSeePriority ? priorityFilter || undefined : undefined,
    })
      .then((data) => {
        if (!cancelled) {
          setResult(data);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudieron cargar las incidencias",
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    page,
    sortBy,
    sortDir,
    debouncedSearch,
    assigneeFilter,
    categoryFilter,
    statusFilter,
    priorityFilter,
    canSeePriority,
    reloadKey,
  ]);

  function handleSort(field: IncidentSortField) {
    setPage(1);
    if (sortBy === field) {
      setSortDir((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }
    setSortBy(field);
    setSortDir("asc");
  }

  const handleSelectionChange = useCallback((ids: Set<string>) => {
    setSelectedIds(ids);
  }, []);

  async function handleClassify() {
    setClassifying(true);
    setFeedback(null);

    try {
      const classifyResult = await classifyIncidents(
        selectedIds.size > 0
          ? { incidentIds: [...selectedIds] }
          : { allUnclassified: true },
      );
      const parts: string[] = [];
      if (classifyResult.classified > 0) {
        parts.push(`${classifyResult.classified} clasificadas`);
      }
      if (classifyResult.failed > 0) {
        parts.push(`${classifyResult.failed} sin clasificar`);
      }
      if (classifyResult.skipped > 0) {
        parts.push(`${classifyResult.skipped} no encontradas`);
      }
      setFeedback(parts.length > 0 ? parts.join(", ") : "Ninguna pendiente");
      setSelectedIds(new Set());
      setReloadKey((k) => k + 1);
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : "Error al clasificar",
      );
    } finally {
      setClassifying(false);
    }
  }

  const incidents = result?.items ?? [];
  const total = result?.total ?? 0;
  const emptyMessage = debouncedSearch
    ? "Sin resultados."
    : "No hay incidencias.";

  return (
    <section className="mb-10">
      <h2 className="mb-4 text-lg font-semibold text-[var(--ink)]">
        Incidencias
      </h2>

      <div className="mb-4">
        <label htmlFor="staff-incident-search" className="sr-only">
          Buscar por título, descripción o dirección
        </label>
        <input
          id="staff-incident-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar por título, descripción o dirección"
          className="w-full rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
        />
      </div>

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="w-full sm:w-52">
          <label htmlFor="staff-incident-status-filter" className="sr-only">
            Filtrar por estado
          </label>
          <select
            id="staff-incident-status-filter"
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as IncidentStatus | "")
            }
            className="w-full rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
          >
            <option value="">Todos los estados</option>
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {statusLabels[status]}
              </option>
            ))}
          </select>
        </div>
        {canSeePriority && (
          <div className="w-full sm:w-52">
            <label htmlFor="staff-incident-priority-filter" className="sr-only">
              Filtrar por prioridad
            </label>
            <select
              id="staff-incident-priority-filter"
              value={priorityFilter}
              onChange={(event) =>
                setPriorityFilter(event.target.value as IncidentPriority | "")
              }
              className="w-full rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
            >
              <option value="">Todas las prioridades</option>
              {PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {priorityLabels[priority]}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="w-full sm:w-64">
          <label htmlFor="staff-incident-category-filter" className="sr-only">
            Filtrar por categoría
          </label>
          <select
            id="staff-incident-category-filter"
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            className="w-full rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
          >
            <option value="">Todas las categorías</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
        {isAdmin && (
          <div className="w-full sm:w-64">
            <label htmlFor="staff-incident-assignee-filter" className="sr-only">
              Filtrar por técnico asignado
            </label>
            <select
              id="staff-incident-assignee-filter"
              value={assigneeFilter}
              onChange={(event) => setAssigneeFilter(event.target.value)}
              className="w-full rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
            >
              <option value="">Todos los técnicos</option>
              <option value="unassigned">Sin asignar</option>
              {assignees.map((assignee) => (
                <option key={assignee.id} value={assignee.id}>
                  {assignee.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {isAdmin && (
        <div className="mb-4 flex items-center gap-3">
          <button
            type="button"
            onClick={() => void handleClassify()}
            disabled={classifying}
            className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2 text-sm font-semibold text-[var(--ink)] disabled:opacity-60"
          >
            {classifying
              ? "Clasificando…"
              : selectedIds.size > 0
                ? `Clasificar seleccionadas (${selectedIds.size})`
                : "Clasificar no clasificadas"}
          </button>
          {feedback && (
            <span className="text-sm text-[var(--muted)]">{feedback}</span>
          )}
        </div>
      )}

      {error && (
        <p className="mb-4 text-sm text-[var(--bad)]" role="alert">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-4">
        {loading ? (
          <p className="text-[var(--muted)]">Cargando incidencias…</p>
        ) : incidents.length === 0 ? (
          <p className="text-[var(--muted)]">{emptyMessage}</p>
        ) : (
          <>
            <IncidentsTable
              incidents={incidents}
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={handleSort}
              showAssigneeColumn={isAdmin}
              showPriorityColumn={canSeePriority}
              selectable={isAdmin}
              selectedIds={selectedIds}
              onSelectionChange={handleSelectionChange}
            />
            <Pagination
              page={result?.page ?? page}
              pageSize={result?.pageSize ?? DEFAULT_PAGE_SIZE}
              total={total}
              onPageChange={setPage}
            />
          </>
        )}
      </div>
    </section>
  );
}
