import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { IncidentsTable } from "../components/IncidentsTable";
import { Pagination } from "../components/Pagination";
import type { AuthUser } from "../services/auth";
import {
  listAssignees,
  listIncidents,
  type AssigneeUser,
  type IncidentSortField,
  type PaginatedIncidents,
  type SortDirection,
} from "../services/incidents";

type IncidentsPageProps = {
  user: AuthUser;
};

const DEFAULT_PAGE_SIZE = 10;

export function IncidentsPage({ user }: IncidentsPageProps) {
  const [result, setResult] = useState<PaginatedIncidents | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<IncidentSortField>("createdAt");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [assignees, setAssignees] = useState<AssigneeUser[]>([]);
  const canCreate = user.role === "CITIZEN" || user.role === "ADMIN";
  const isAdmin = user.role === "ADMIN";

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, assigneeFilter]);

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
    setLoading(true);
    setError(null);

    void listIncidents({
      page,
      pageSize: DEFAULT_PAGE_SIZE,
      sortBy,
      sortDir,
      search: debouncedSearch || undefined,
      assigneeId: assigneeFilter || undefined,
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
  }, [page, sortBy, sortDir, debouncedSearch, assigneeFilter]);

  function handleSort(field: IncidentSortField) {
    setPage(1);
    if (sortBy === field) {
      setSortDir((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }
    setSortBy(field);
    setSortDir("asc");
  }

  const incidents = result?.items ?? [];
  const total = result?.total ?? 0;
  const emptyMessage = debouncedSearch
    ? "Sin resultados."
    : "No hay incidencias.";

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-6 py-16">
      <p className="mb-2 text-sm font-semibold tracking-wide text-[var(--accent)] uppercase">
        Vivir Miranda · Mailbox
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

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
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
    </main>
  );
}
