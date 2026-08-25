import { useEffect, useState } from "react";
import { fetchHealth, type HealthResponse } from "../services/api";
import type { AuthUser, Role } from "../services/auth";
import { logout } from "../services/auth";

type HomePageProps = {
  user: AuthUser;
  onLoggedOut: () => void;
};

type LoadState =
  | { kind: "loading" }
  | { kind: "ok"; data: HealthResponse }
  | { kind: "error"; message: string };

const roleLabels: Record<Role, string> = {
  CITIZEN: "Ciudadano",
  TECHNICIAN: "Técnico",
  ADMIN: "Administrador",
};

export function HomePage({ user, onLoggedOut }: HomePageProps) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void fetchHealth()
      .then((data) => {
        if (!cancelled) setState({ kind: "ok", data });
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setState({
            kind: "error",
            message: error instanceof Error ? error.message : "Unknown error",
          });
        }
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
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6 py-16">
      <p className="mb-2 text-sm font-semibold tracking-wide text-[var(--accent)] uppercase">
        Mailbox
      </p>
      <h1 className="mb-3 text-4xl font-semibold tracking-tight text-[var(--ink)]">
        Buzón ciudadano
      </h1>
      <p className="mb-4 text-base text-[var(--muted)]">
        Hola, {user.name}. Rol: {roleLabels[user.role]}.
      </p>
      <p className="mb-8 text-base text-[var(--muted)]">
        Scaffold hexagonal listo. El health check confirma backend y PostgreSQL.
      </p>

      <section aria-live="polite" className="mb-8">
        {state.kind === "loading" && (
          <p className="text-[var(--muted)]">Comprobando API…</p>
        )}
        {state.kind === "ok" && (
          <p className="text-[var(--ok)]">
            API {state.data.status} · base de datos {state.data.database}
          </p>
        )}
        {state.kind === "error" && (
          <p className="text-[var(--bad)]">
            No se pudo contactar la API: {state.message}
          </p>
        )}
      </section>

      <button
        type="button"
        onClick={() => void handleLogout()}
        disabled={loggingOut}
        className="w-fit rounded-md border border-[#c5d0db] bg-white px-4 py-2 text-sm font-semibold text-[var(--ink)] disabled:opacity-60"
      >
        {loggingOut ? "Cerrando sesión…" : "Cerrar sesión"}
      </button>
    </main>
  );
}
