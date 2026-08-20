import { useEffect, useState } from "react";
import { fetchHealth, type HealthResponse } from "../services/api";

type LoadState =
  | { kind: "loading" }
  | { kind: "ok"; data: HealthResponse }
  | { kind: "error"; message: string };

export function HomePage() {
  const [state, setState] = useState<LoadState>({ kind: "loading" });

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

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6 py-16">
      <p className="mb-2 text-sm font-semibold tracking-wide text-[var(--accent)] uppercase">
        Mailbox
      </p>
      <h1 className="mb-3 text-4xl font-semibold tracking-tight text-[var(--ink)]">
        Buzón ciudadano
      </h1>
      <p className="mb-10 text-base text-[var(--muted)]">
        Scaffold hexagonal listo. El health check confirma backend y PostgreSQL.
      </p>

      <section aria-live="polite">
        {state.kind === "loading" && (
          <p className="text-[var(--muted)]">Comprobando API…</p>
        )}
        {state.kind === "ok" && (
          <p className="text-[var(--ok)]">
            API {state.data.status} · base de datos {state.data.database}
          </p>
        )}
        {state.kind === "error" && (
          <p className="text-[var(--bad)]">No se pudo contactar la API: {state.message}</p>
        )}
      </section>
    </main>
  );
}
