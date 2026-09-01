import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { NotificationBell } from "../components/NotificationBell";
import { IncidentStatusBadge } from "../components/IncidentStatusBadge";
import type { AuthUser, Role } from "../services/auth";
import { logout } from "../services/auth";
import { listIncidents, type PublicIncident } from "../services/incidents";
import { formatDate, isOpenIncident, isAssignedToUser } from "./incidentLabels";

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
    if (!showHomeIncidents) return;

    let cancelled = false;
    setIncidentsLoading(true);
    setIncidentsError(null);

    void listIncidents({ pageSize: 100 })
      .then((data) => {
        if (!cancelled) {
          setOpenIncidents(
            data.items.filter((incident) =>
              isCitizen
                ? isOpenIncident(incident.status)
                : isAssignedToUser(incident, user.id) &&
                  isOpenIncident(incident.status),
            ),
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
  }, [showHomeIncidents, isCitizen, user.id]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
      onLoggedOut();
    } catch {
      setLoggingOut(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col px-6 py-16">
      <header className="mb-10 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-2 text-sm font-semibold tracking-wide text-[var(--accent)] uppercase">
            Vivir Miranda · Mailbox
          </p>
          <h1 className="mb-2 text-4xl font-semibold tracking-tight text-[var(--ink)]">
            Inicio
          </h1>
          <p className="text-base text-[var(--muted)]">
            Hola, {user.name}. Rol: {roleLabels[user.role]}.
          </p>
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
      </header>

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
                      <IncidentStatusBadge status={incident.status} />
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

      <section>
        <h2 className="mb-4 text-lg font-semibold text-[var(--ink)]">
          Funcionalidades
        </h2>

        <ul className="flex flex-col gap-3">
          {isCitizen && (
            <li>
              <Link
                to="/incidents/new"
                className="block rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-5 py-4 transition hover:border-[var(--accent)]"
              >
                <span className="block text-base font-semibold text-[var(--ink)]">
                  Reportar incidencia
                </span>
                <span className="mt-1 block text-sm text-[var(--muted)]">
                  Crea un nuevo reporte ciudadano.
                </span>
              </Link>
            </li>
          )}

          {canManageIncidents && (
            <li>
              <Link
                to="/incidents"
                className="block rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-5 py-4 transition hover:border-[var(--accent)]"
              >
                <span className="block text-base font-semibold text-[var(--ink)]">
                  Incidencias
                </span>
                <span className="mt-1 block text-sm text-[var(--muted)]">
                  Gestiona el listado completo de incidencias.
                </span>
              </Link>
            </li>
          )}

          {isAdmin && (
            <li>
              <Link
                to="/admin/users"
                className="block rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-5 py-4 transition hover:border-[var(--accent)]"
              >
                <span className="block text-base font-semibold text-[var(--ink)]">
                  Gestionar usuarios
                </span>
                <span className="mt-1 block text-sm text-[var(--muted)]">
                  Crear, editar y eliminar cuentas de acceso.
                </span>
              </Link>
            </li>
          )}
        </ul>
      </section>
    </main>
  );
}
