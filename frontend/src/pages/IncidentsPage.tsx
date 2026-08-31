import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { AuthUser } from "../services/auth";
import { listIncidents, type PublicIncident } from "../services/incidents";
import { formatDate, statusLabels } from "./incidentLabels";

type IncidentsPageProps = {
  user: AuthUser;
};

export function IncidentsPage({ user }: IncidentsPageProps) {
  const [incidents, setIncidents] = useState<PublicIncident[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const canCreate = user.role === "CITIZEN" || user.role === "ADMIN";

  useEffect(() => {
    let cancelled = false;

    void listIncidents()
      .then((data) => {
        if (!cancelled) {
          setIncidents(data);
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
  }, []);

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col px-6 py-16">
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

      {error && (
        <p className="mb-4 text-sm text-[var(--bad)]" role="alert">
          {error}
        </p>
      )}

      <section>
        {loading ? (
          <p className="text-[var(--muted)]">Cargando incidencias…</p>
        ) : incidents.length === 0 ? (
          <p className="text-[var(--muted)]">No hay incidencias.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {incidents.map((incident) => (
              <li
                key={incident.id}
                className="border-b border-[var(--border)] py-3"
              >
                <Link
                  to={`/incidents/${incident.id}`}
                  className="block rounded-md transition hover:bg-[#f4f7fa] px-2 py-1 -mx-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-[var(--ink)]">
                      {incident.title}
                    </p>
                    <span className="rounded-full bg-[var(--badge)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink)]">
                      {statusLabels[incident.status]}
                    </span>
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
    </main>
  );
}
