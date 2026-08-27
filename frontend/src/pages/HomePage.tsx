import { Link } from "react-router-dom";
import { useState } from "react";
import type { AuthUser, Role } from "../services/auth";
import { logout } from "../services/auth";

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
  const isAdmin = user.role === "ADMIN";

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
            Mailbox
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
          className="rounded-md border border-[#c5d0db] bg-white px-4 py-2 text-sm font-semibold text-[var(--ink)] disabled:opacity-60"
        >
          {loggingOut ? "Cerrando sesión…" : "Cerrar sesión"}
        </button>
      </header>

      <section>
        <h2 className="mb-4 text-lg font-semibold text-[var(--ink)]">
          Funcionalidades
        </h2>

        {isAdmin ? (
          <ul className="flex flex-col gap-3">
            <li>
              <Link
                to="/admin/users"
                className="block rounded-md border border-[#c5d0db] bg-white px-5 py-4 transition hover:border-[var(--accent)]"
              >
                <span className="block text-base font-semibold text-[var(--ink)]">
                  Gestionar usuarios
                </span>
                <span className="mt-1 block text-sm text-[var(--muted)]">
                  Crear, editar y eliminar cuentas de acceso.
                </span>
              </Link>
            </li>
          </ul>
        ) : (
          <p className="text-base text-[var(--muted)]">
            Próximamente habrá más funcionalidades disponibles para tu rol.
          </p>
        )}
      </section>
    </main>
  );
}
