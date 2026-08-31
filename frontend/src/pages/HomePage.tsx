import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import type { AuthUser, Role } from "../services/auth";
import { logout } from "../services/auth";
import { listNotifications } from "../services/notifications";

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
  const [unreadCount, setUnreadCount] = useState(0);
  const isAdmin = user.role === "ADMIN";
  const isCitizen = user.role === "CITIZEN";
  const canManageIncidents = user.role === "TECHNICIAN" || isAdmin;

  useEffect(() => {
    let cancelled = false;

    void listNotifications()
      .then((items) => {
        if (!cancelled) {
          setUnreadCount(items.filter((item) => !item.readAt).length);
        }
      })
      .catch(() => {
        if (!cancelled) setUnreadCount(0);
      });

    return () => {
      cancelled = true;
    };
  }, []);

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
        <button
          type="button"
          onClick={() => void handleLogout()}
          disabled={loggingOut}
          className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2 text-sm font-semibold text-[var(--ink)] disabled:opacity-60"
        >
          {loggingOut ? "Cerrando sesión…" : "Cerrar sesión"}
        </button>
      </header>

      <section>
        <h2 className="mb-4 text-lg font-semibold text-[var(--ink)]">
          Funcionalidades
        </h2>

        <ul className="flex flex-col gap-3">
          {isCitizen && (
            <>
              <li>
                <Link
                  to="/incidents"
                  className="block rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-5 py-4 transition hover:border-[var(--accent)]"
                >
                  <span className="block text-base font-semibold text-[var(--ink)]">
                    Mis incidencias
                  </span>
                  <span className="mt-1 block text-sm text-[var(--muted)]">
                    Consulta el estado de tus reportes.
                  </span>
                </Link>
              </li>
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
            </>
          )}

          {canManageIncidents && (
            <>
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
              <li>
                <Link
                  to="/notifications"
                  className="block rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-5 py-4 transition hover:border-[var(--accent)]"
                >
                  <span className="flex items-center gap-2 text-base font-semibold text-[var(--ink)]">
                    Notificaciones
                    {unreadCount > 0 && (
                      <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-xs font-semibold text-white">
                        {unreadCount}
                      </span>
                    )}
                  </span>
                  <span className="mt-1 block text-sm text-[var(--muted)]">
                    Avisos de incidencias asignadas.
                  </span>
                </Link>
              </li>
            </>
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
