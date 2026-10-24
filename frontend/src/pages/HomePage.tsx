import { Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { IncidentClustersSection } from "../components/IncidentClustersSection";
import { IncidentMap } from "../components/IncidentMap";
import { IncidentsTable } from "../components/IncidentsTable";
import { IncidentPriorityBadge } from "../components/IncidentPriorityBadge";
import { IncidentStatusBadge } from "../components/IncidentStatusBadge";
import { StaffIncidentsSection } from "../components/StaffIncidentsSection";
import { listCategories, type IncidentCategory } from "../services/categories";
import {
  hasElevatedPrivileges,
  isStaff,
  type AuthUser,
  type Role,
} from "../services/auth";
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
};

type HomeLocationState = {
  autoRecluster?: boolean;
};

const roleLabels: Record<Role, string> = {
  CITIZEN: "Ciudadano",
  TECHNICIAN: "Técnico",
  TECH_LEAD: "Jefe técnico",
  ADMIN: "Administrador",
};

export function HomePage({ user }: HomePageProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [autoReclusterToken, setAutoReclusterToken] = useState(0);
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
  const isAdmin = hasElevatedPrivileges(user.role);
  const isCitizen = user.role === "CITIZEN";
  const isTechnician = user.role === "TECHNICIAN";
  const showStaffIncidents = isStaff(user.role);
  const canCreate =
    user.role === "CITIZEN" || hasElevatedPrivileges(user.role);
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
    const state = location.state as HomeLocationState | null;
    if (!state?.autoRecluster) {
      return;
    }
    setAutoReclusterToken((token) => token + 1);
    navigate({ pathname: "/", hash: "clusters" }, { replace: true, state: {} });
  }, [location.state, navigate]);

  useEffect(() => {
    if (location.hash !== "#clusters") {
      return;
    }
    const frame = window.requestAnimationFrame(() => {
      document.getElementById("clusters")?.scrollIntoView({ behavior: "smooth" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [location.hash, autoReclusterToken]);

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

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-6 pt-6 pb-16">
      <p className="mb-4 text-base text-[var(--muted)]">
        Hola, {user.name}.
        {import.meta.env.DEV ? ` Rol: ${roleLabels[user.role]}.` : null}
      </p>

      {canCreate && (
        <div className="mb-10">
          <Link
            to="/incidents/new"
            className="inline-block rounded-md bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white"
          >
            Reportar incidencia
          </Link>
        </div>
      )}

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
          <IncidentMap mode="view" markers={mapMarkers} />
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

      {showStaffIncidents && <StaffIncidentsSection user={user} />}

      {isAdmin && (
        <div className="mb-10">
          <IncidentClustersSection
            autoReclusterToken={autoReclusterToken}
          />
        </div>
      )}
    </main>
  );
}
