import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { IncidentClustersSection } from "../components/IncidentClustersSection";
import { IncidentsTable } from "../components/IncidentsTable";
import { Pagination } from "../components/Pagination";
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
} from "./incidentLabels";

type IncidentsPageProps = {
  user: AuthUser;
};

const DEFAULT_PAGE_SIZE = 10;

type IncidentsLocationState = {
  autoRecluster?: boolean;
};

export function IncidentsPage({ user }: IncidentsPageProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [autoStartRecluster] = useState(
    () =>
      (location.state as IncidentsLocationState | null)?.autoRecluster === true,
  );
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
  const canCreate =
    user.role === "CITIZEN" || hasElevatedPrivileges(user.role);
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
    if (!autoStartRecluster) {
      return;
    }
    navigate(location.pathname, { replace: true, state: {} });
  }, [autoStartRecluster, location.pathname, navigate]);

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
    if (selectedIds.size === 0) return;
    setClassifying(true);
    setFeedback(null);

    try {
      const result = await classifyIncidents([...selectedIds]);
      const parts: string[] = [];
      if (result.classified > 0) parts.push(`${result.classified} clasificadas`);
      if (result.failed > 0) parts.push(`${result.failed} sin clasificar`);
      if (result.skipped > 0) parts.push(`${result.skipped} no encontradas`);
      setFeedback(parts.join(", "));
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
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-6 pb-16">
      <p className="mb-2 text-sm font-semibold tracking-wide text-[var(--accent)] uppercase">
        Buzon Incidencias MdE
      </p>
      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-4xl font-semibold tracking-tight text-[var(--ink)]">
          Incidencias
        </h1>
        <Link
          to="/"
          className="text-sm font-semibold text-[var(--accent)] hover:underline"
        >
          ← Volver al inicio
        </Link>
      </div>

      {canCreate && (
        <div className="mb-6">
          <Link
            to="/incidents/new"
            className="inline-block rounded-md bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white"
          >
            Nueva incidencia
          </Link>
        </div>
      )}

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="min-w-0 flex-1 basis-full lg:basis-auto">
          <label htmlFor="incident-search" className="sr-only">
            Buscar por título, descripción o dirección
          </label>
          <input
            id="incident-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por título, descripción o dirección"
            className="w-full rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
          />
        </div>
        <div className="w-full sm:w-52">
          <label htmlFor="incident-status-filter" className="sr-only">
            Filtrar por estado
          </label>
          <select
            id="incident-status-filter"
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
            <label htmlFor="incident-priority-filter" className="sr-only">
              Filtrar por prioridad
            </label>
            <select
              id="incident-priority-filter"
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
          <label htmlFor="incident-category-filter" className="sr-only">
            Filtrar por categoría
          </label>
          <select
            id="incident-category-filter"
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
            <label htmlFor="incident-assignee-filter" className="sr-only">
              Filtrar por técnico asignado
            </label>
            <select
              id="incident-assignee-filter"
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

      {isAdmin && selectedIds.size > 0 && (
        <div className="mb-4 flex items-center gap-3">
          <button
            type="button"
            onClick={() => void handleClassify()}
            disabled={classifying}
            className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2 text-sm font-semibold text-[var(--ink)] disabled:opacity-60"
          >
            {classifying
              ? "Clasificando…"
              : `Clasificar seleccionadas (${selectedIds.size})`}
          </button>
          {feedback && (
            <span className="text-sm text-[var(--muted)]">{feedback}</span>
          )}
        </div>
      )}

      {feedback && selectedIds.size === 0 && (
        <p className="mb-4 text-sm text-[var(--muted)]">{feedback}</p>
      )}

      {error && (
        <p className="mb-4 text-sm text-[var(--bad)]" role="alert">
          {error}
        </p>
      )}

      <section className="flex flex-col gap-4">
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
      </section>

      {isAdmin && (
        <IncidentClustersSection
          selectedIncidentIds={[...selectedIds]}
          autoStartRecluster={autoStartRecluster}
        />
      )}
    </main>
  );
}
