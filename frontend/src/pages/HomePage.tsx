import { Link } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { IncidentClustersSection } from "../components/IncidentClustersSection";
import { IncidentMap } from "../components/IncidentMap";
import { IncidentsTable } from "../components/IncidentsTable";
import { NotificationBell } from "../components/NotificationBell";
import { IncidentPriorityBadge } from "../components/IncidentPriorityBadge";
import { IncidentStatusBadge } from "../components/IncidentStatusBadge";
import { listCategories, type IncidentCategory } from "../services/categories";
import type { AuthUser, Role } from "../services/auth";
import { logout } from "../services/auth";
import {
  listIncidents,
  type IncidentPriority,
  type IncidentSortField,
  type IncidentStatus,
  type PublicIncident,
  type SortDirection,
} from "../services/incidents";
import {
  formatDate,
  isOpenIncident,
  isAssignedToUser,
  priorityLabels,
  PRIORITIES,
  statusLabels,
} from "./incidentLabels";

const PRIORITY_RANK: Record<IncidentPriority, number> = {
  LOW: 0,
  MEDIUM: 1,
  HIGH: 2,
  CRITICAL: 3,
};

const OPEN_STATUSES: IncidentStatus[] = ["OPEN", "IN_PROGRESS"];

function sortIncidents(
  incidents: PublicIncident[],
  sortBy: IncidentSortField,
  sortDir: SortDirection,
): PublicIncident[] {
  return [...incidents].sort((a, b) => {
    let comparison = 0;

    switch (sortBy) {
      case "title":
        comparison = a.title.localeCompare(b.title);
        break;
      case "status":
        comparison = a.status.localeCompare(b.status);
        break;
      case "priority": {
        const aRank = a.priority ? PRIORITY_RANK[a.priority] : -1;
        const bRank = b.priority ? PRIORITY_RANK[b.priority] : -1;
        comparison = aRank - bRank;
        break;
      }
      case "createdAt":
        comparison =
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        break;
      case "category": {
        const aName = a.categoryName ?? "";
        const bName = b.categoryName ?? "";
        if (!aName && bName) return 1;
        if (aName && !bName) return -1;
        comparison = aName.localeCompare(bName);
        break;
      }
    }

    return sortDir === "asc" ? comparison : -comparison;
  });
}

function withCoordinates(incidents: PublicIncident[]): PublicIncident[] {
  return incidents.filter(
    (incident) => incident.latitude !== null && incident.longitude !== null,
  );
}

type HomePageProps = {
  user: AuthUser;
  onLoggedOut: () => void;
};

const roleLabels: Record<Role, string> = {
  CITIZEN: "Ciudadano",
  TECHNICIAN: "Técnico",
  ADMIN: "Administrador",
};

export function HomePage({ user, onLoggedOut }: HomePageProps) {
  const [loggingOut, setLoggingOut] = useState(false);
  const [openIncidents, setOpenIncidents] = useState<PublicIncident[]>([]);
  const [incidentsLoading, setIncidentsLoading] = useState(false);
  const [incidentsError, setIncidentsError] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<IncidentSortField>("createdAt");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [categories, setCategories] = useState<IncidentCategory[]>([]);
  const [statusFilter, setStatusFilter] = useState<IncidentStatus | "">("");
  const [priorityFilter, setPriorityFilter] = useState<IncidentPriority | "">(
    "",
  );
  const [categoryFilter, setCategoryFilter] = useState("");
  const isAdmin = user.role === "ADMIN";
  const isCitizen = user.role === "CITIZEN";
  const isTechnician = user.role === "TECHNICIAN";
  const canManageIncidents = isTechnician || isAdmin;
  const showHomeIncidents = isCitizen || isTechnician;
  const homeIncidentsTitle = isCitizen
    ? "Incidencias abiertas"
    : "Incidencias asignadas";
  const homeIncidentsEmptyMessage = isCitizen
    ? "No tienes incidencias abiertas."
    : "No tienes incidencias asignadas.";

  useEffect(() => {
    let cancelled = false;
    setIncidentsLoading(true);
    setIncidentsError(null);

    void listIncidents({ pageSize: 100 })
      .then((data) => {
        if (!cancelled) {
          setOpenIncidents(
            data.items.filter((incident) => {
              if (!isOpenIncident(incident.status)) return false;
              if (isCitizen) return true;
              if (isTechnician) {
                return isAssignedToUser(incident, user.id);
              }
              return true;
            }),
          );
          setIncidentsLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setIncidentsError(
            err instanceof Error
              ? err.message
              : "No se pudieron cargar las incidencias",
          );
          setIncidentsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isCitizen, isTechnician, user.id]);

  useEffect(() => {
    if (!isAdmin) return;

    let cancelled = false;
    void listCategories()
      .then((items) => {
        if (!cancelled) setCategories(items);
      })
      .catch(() => {
        if (!cancelled) setCategories([]);
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  const sortedCitizenIncidents = useMemo(
    () => sortIncidents(openIncidents, sortBy, sortDir),
    [openIncidents, sortBy, sortDir],
  );

  const mapIncidents = useMemo(() => {
    let items = withCoordinates(openIncidents);
    if (isAdmin) {
      if (statusFilter) {
        items = items.filter((incident) => incident.status === statusFilter);
      }
      if (priorityFilter) {
        items = items.filter(
          (incident) => incident.priority === priorityFilter,
        );
      }
      if (categoryFilter) {
        items = items.filter(
          (incident) => incident.categoryId === categoryFilter,
        );
      }
    }
    return items;
  }, [openIncidents, isAdmin, statusFilter, priorityFilter, categoryFilter]);

  const mapMarkers = useMemo(
    () =>
      mapIncidents.map((incident) => ({
        id: incident.id,
        title: incident.title,
        latitude: incident.latitude!,
        longitude: incident.longitude!,
      })),
    [mapIncidents],
  );

  function handleSort(field: IncidentSortField) {
    if (sortBy === field) {
      setSortDir((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }
    setSortBy(field);
    setSortDir("asc");
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
      onLoggedOut();
    } catch {
      setLoggingOut(false);
    }
  }

  const contentMaxWidth =
    isCitizen || isAdmin ? "max-w-5xl" : "max-w-2xl";

  const navLinkClassName =
    "group relative rounded-md px-3 py-2 text-sm font-semibold text-[var(--ink)] transition hover:bg-[var(--badge)] hover:text-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]";

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-40 border-b border-[var(--border)] bg-[var(--surface-elevated)]">
        <div
          className={`mx-auto flex flex-wrap items-center justify-between gap-3 px-6 py-3 ${contentMaxWidth}`}
        >
          <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-wide text-[var(--accent)] uppercase">
                Buzon Incidencias MdE
              </p>
              <h1 className="text-lg font-semibold tracking-tight text-[var(--ink)]">
                Inicio
              </h1>
            </div>
            <nav
              aria-label="Funcionalidades"
              className="flex flex-wrap items-center gap-1"
            >
              {isCitizen && (
                <Link
                  to="/incidents/new"
                  title="Crea un nuevo reporte ciudadano."
                  className={navLinkClassName}
                >
                  Reportar incidencia
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute top-full left-1/2 z-50 mt-1 w-max max-w-xs -translate-x-1/2 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs font-normal text-[var(--muted)] opacity-0 shadow-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                  >
                    Crea un nuevo reporte ciudadano.
                  </span>
                </Link>
              )}
              {canManageIncidents && (
                <Link
                  to="/incidents"
                  title="Gestiona el listado completo de incidencias."
                  className={navLinkClassName}
                >
                  Incidencias
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute top-full left-1/2 z-50 mt-1 w-max max-w-xs -translate-x-1/2 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs font-normal text-[var(--muted)] opacity-0 shadow-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                  >
                    Gestiona el listado completo de incidencias.
                  </span>
                </Link>
              )}
              {isAdmin && (
                <Link
                  to="/admin/users"
                  title="Crear, editar y eliminar cuentas de acceso."
                  className={navLinkClassName}
                >
                  Gestionar usuarios
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute top-full left-1/2 z-50 mt-1 w-max max-w-xs -translate-x-1/2 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs font-normal text-[var(--muted)] opacity-0 shadow-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                  >
                    Crear, editar y eliminar cuentas de acceso.
                  </span>
                </Link>
              )}
            </nav>
          </div>
          <div className="flex items-center gap-2">
            {canManageIncidents && <NotificationBell />}
            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={loggingOut}
              className="cursor-pointer rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2 text-sm font-semibold text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loggingOut ? "Cerrando sesión…" : "Cerrar sesión"}
            </button>
          </div>
        </div>
      </header>

      <main
        className={`mx-auto flex min-h-screen flex-col px-6 pt-28 pb-16 ${contentMaxWidth}`}
      >
        <p className="mb-10 text-base text-[var(--muted)]">
          Hola, {user.name}. Rol: {roleLabels[user.role]}.
        </p>

      <section className="mb-10">
        <h2 className="mb-4 text-lg font-semibold text-[var(--ink)]">
          Mapa de incidencias
        </h2>

        {isAdmin && (
          <div className="mb-4 flex flex-wrap gap-3">
            <div className="w-full sm:w-52">
              <label htmlFor="home-map-status-filter" className="sr-only">
                Filtrar por estado
              </label>
              <select
                id="home-map-status-filter"
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value as IncidentStatus | "")
                }
                className="w-full rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
              >
                <option value="">Todos los estados abiertos</option>
                {OPEN_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {statusLabels[status]}
                  </option>
                ))}
              </select>
            </div>
            <div className="w-full sm:w-52">
              <label htmlFor="home-map-priority-filter" className="sr-only">
                Filtrar por prioridad
              </label>
              <select
                id="home-map-priority-filter"
                value={priorityFilter}
                onChange={(event) =>
                  setPriorityFilter(
                    event.target.value as IncidentPriority | "",
                  )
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
            <div className="w-full sm:w-64">
              <label htmlFor="home-map-category-filter" className="sr-only">
                Filtrar por categoría
              </label>
              <select
                id="home-map-category-filter"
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
          </div>
        )}

        {incidentsError && (
          <p className="mb-4 text-sm text-[var(--bad)]" role="alert">
            {incidentsError}
          </p>
        )}

        {incidentsLoading ? (
          <p className="text-[var(--muted)]">Cargando mapa…</p>
        ) : mapMarkers.length === 0 ? (
          <p className="text-[var(--muted)]">
            No hay incidencias con ubicación para mostrar en el mapa.
          </p>
        ) : (
          <IncidentMap
            mode="view"
            markers={mapMarkers}
            linkState={{ from: "home" }}
          />
        )}
      </section>

      {showHomeIncidents && (
        <section className="mb-10">
          <h2 className="mb-4 text-lg font-semibold text-[var(--ink)]">
            {homeIncidentsTitle}
          </h2>

          {incidentsError && (
            <p className="mb-4 text-sm text-[var(--bad)]" role="alert">
              {incidentsError}
            </p>
          )}

          {incidentsLoading ? (
            <p className="text-[var(--muted)]">Cargando incidencias…</p>
          ) : openIncidents.length === 0 ? (
            <p className="text-[var(--muted)]">{homeIncidentsEmptyMessage}</p>
          ) : isCitizen ? (
            <IncidentsTable
              incidents={sortedCitizenIncidents}
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={handleSort}
              linkState={{ from: "home" }}
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {openIncidents.map((incident) => (
                <li
                  key={incident.id}
                  className="border-b border-[var(--border)] py-3"
                >
                  <Link
                    to={`/incidents/${incident.id}`}
                    state={{ from: "home" }}
                    className="-mx-2 block rounded-md px-2 py-1 transition hover:bg-[#f4f7fa]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-[var(--ink)]">
                        {incident.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        {incident.priority && (
                          <IncidentPriorityBadge priority={incident.priority} />
                        )}
                        <IncidentStatusBadge status={incident.status} />
                      </div>
                    </div>
                    <p className="mt-1 text-sm text-[var(--muted)]">
                      {incident.address} · {formatDate(incident.createdAt)}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {isAdmin && (
        <div className="mb-10">
          <IncidentClustersSection showReclusterAction={false} />
        </div>
      )}
      </main>
    </>
  );
}
