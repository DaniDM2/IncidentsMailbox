import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import type { AuthUser } from "../services/auth";
import { canManageUsers, logout } from "../services/auth";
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
  const showUserManagement = canManageUsers(user.role);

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
    <header className="sticky top-0 z-[1100] border-b border-[var(--border)] bg-[var(--surface-elevated)]">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:gap-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <Link
            to="/"
            className="min-w-0 shrink rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <p className="truncate text-xs font-semibold tracking-wide text-[var(--accent)] uppercase">
              Buzon Incidencias MdE
            </p>
          </Link>
          <nav
            aria-label="Funcionalidades"
            className="flex shrink-0 items-center gap-1"
          >
            {showUserManagement && (
              <NavLink to="/admin/users" className={navClassName}>
                Gestionar usuarios
                <span role="tooltip" className={tooltipClassName}>
                  Crear, editar y eliminar cuentas de acceso.
                </span>
              </NavLink>
            )}
          </nav>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <NotificationBell />
          <button
            type="button"
            onClick={() => void handleLogout()}
            disabled={loggingOut}
            aria-label={loggingOut ? "Cerrando sesión…" : "Cerrar sesión"}
            className="cursor-pointer rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm font-semibold text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-60 sm:px-4"
          >
            {loggingOut ? (
              <>
                <span className="sm:hidden">…</span>
                <span className="hidden sm:inline">Cerrando sesión…</span>
              </>
            ) : (
              <>
                <span className="sm:hidden">Salir</span>
                <span className="hidden sm:inline">Cerrar sesión</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
