import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import type { AuthUser } from "../services/auth";
import { logout } from "../services/auth";
import { NotificationBell } from "./NotificationBell";

type AppHeaderProps = {
  user: AuthUser;
  onLoggedOut: () => void;
};

const navLinkBaseClassName =
  "group relative rounded-md px-3 py-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]";

const tooltipClassName =
  "pointer-events-none absolute top-full left-1/2 z-[1200] mt-1 w-max max-w-xs -translate-x-1/2 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs font-normal text-[var(--muted)] opacity-0 shadow-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100";

function navClassName({ isActive }: { isActive: boolean }): string {
  return [
    navLinkBaseClassName,
    isActive
      ? "bg-[var(--badge)] text-[var(--accent)]"
      : "text-[var(--ink)] hover:bg-[var(--badge)] hover:text-[var(--accent)]",
  ].join(" ");
}

export function AppHeader({ user, onLoggedOut }: AppHeaderProps) {
  const [loggingOut, setLoggingOut] = useState(false);
  const isAdmin = user.role === "ADMIN";
  const isCitizen = user.role === "CITIZEN";
  const canManageIncidents = user.role === "TECHNICIAN" || isAdmin;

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
    <header className="fixed inset-x-0 top-0 z-[1100] border-b border-[var(--border)] bg-[var(--surface-elevated)]">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-4">
          <Link to="/" className="min-w-0 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
            <p className="text-xs font-semibold tracking-wide text-[var(--accent)] uppercase">
              Buzon Incidencias MdE
            </p>
            <span className="text-lg font-semibold tracking-tight text-[var(--ink)]">
              Inicio
            </span>
          </Link>
          <nav
            aria-label="Funcionalidades"
            className="flex flex-wrap items-center gap-1"
          >
            {isCitizen && (
              <NavLink
                to="/incidents/new"
                title="Crea un nuevo reporte ciudadano."
                className={navClassName}
              >
                Reportar incidencia
                <span role="tooltip" className={tooltipClassName}>
                  Crea un nuevo reporte ciudadano.
                </span>
              </NavLink>
            )}
            {canManageIncidents && (
              <NavLink
                to="/incidents"
                end
                title="Gestiona el listado completo de incidencias."
                className={navClassName}
              >
                Incidencias
                <span role="tooltip" className={tooltipClassName}>
                  Gestiona el listado completo de incidencias.
                </span>
              </NavLink>
            )}
            {isAdmin && (
              <NavLink
                to="/admin/users"
                title="Crear, editar y eliminar cuentas de acceso."
                className={navClassName}
              >
                Gestionar usuarios
                <span role="tooltip" className={tooltipClassName}>
                  Crear, editar y eliminar cuentas de acceso.
                </span>
              </NavLink>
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
  );
}
