import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  addClusterMember,
  listClusters,
  pollClusterJob,
  reclusterIncidents,
  removeClusterMember,
  type PublicIncidentCluster,
} from "../services/clusters";

type IncidentClustersSectionProps = {
  selectedIncidentIds: string[];
};

function formatDateRange(
  earliest: string | null,
  latest: string | null,
): string {
  if (!earliest && !latest) {
    return "Sin rango temporal";
  }
  const format = (value: string) =>
    new Date(value).toLocaleDateString("es-ES", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  if (earliest && latest && earliest !== latest) {
    return `${format(earliest)} – ${format(latest)}`;
  }
  return format(earliest ?? latest!);
}

export function IncidentClustersSection({
  selectedIncidentIds,
}: IncidentClustersSectionProps) {
  const [clusters, setClusters] = useState<PublicIncidentCluster[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [reclustering, setReclustering] = useState(false);
  const [addIncidentId, setAddIncidentId] = useState<Record<string, string>>(
    {},
  );
  const [busyClusterId, setBusyClusterId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const reload = useCallback(() => {
    setReloadKey((key) => key + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    void listClusters()
      .then((items) => {
        if (!cancelled) {
          setClusters(items);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudieron cargar los grupos",
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  async function handleRecluster() {
    setReclustering(true);
    setFeedback(null);
    setError(null);

    try {
      const job = await reclusterIncidents(
        selectedIncidentIds.length > 0 ? selectedIncidentIds : undefined,
      );
      setFeedback("Reagrupando con IA…");
      const done = await pollClusterJob(job.id, {
        intervalMs: 800,
        maxAttempts: 90,
      });
      if (done.status === "FAILED") {
        setFeedback(done.error ?? "El reagrupado falló");
      } else {
        const created = done.result?.created ?? 0;
        setFeedback(
          created > 0
            ? `Reagrupado completado: ${created} grupo${created === 1 ? "" : "s"} nuevo${created === 1 ? "" : "s"}.`
            : "Reagrupado completado: sin grupos nuevos (≥5 similares).",
        );
        reload();
      }
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : "Error al reagrupar",
      );
    } finally {
      setReclustering(false);
    }
  }

  async function handleRemove(clusterId: string, incidentId: string) {
    setBusyClusterId(clusterId);
    setFeedback(null);
    try {
      await removeClusterMember(clusterId, incidentId);
      reload();
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : "No se pudo quitar la incidencia",
      );
    } finally {
      setBusyClusterId(null);
    }
  }

  async function handleAdd(clusterId: string) {
    const incidentId = addIncidentId[clusterId]?.trim();
    if (!incidentId) return;

    setBusyClusterId(clusterId);
    setFeedback(null);
    try {
      await addClusterMember(clusterId, incidentId);
      setAddIncidentId((current) => ({ ...current, [clusterId]: "" }));
      reload();
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : "No se pudo añadir la incidencia",
      );
    } finally {
      setBusyClusterId(null);
    }
  }

  return (
    <section className="mt-12 flex flex-col gap-4" aria-labelledby="clusters-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2
            id="clusters-heading"
            className="text-lg font-semibold text-[var(--ink)]"
          >
            Resumen de grupos
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Agrupaciones de incidencias abiertas relacionadas, asistidas por IA.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleRecluster()}
          disabled={reclustering}
          className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2 text-sm font-semibold text-[var(--ink)] disabled:opacity-60"
        >
          {reclustering
            ? "Reagrupando…"
            : selectedIncidentIds.length > 0
              ? `Reagrupar con IA (${selectedIncidentIds.length})`
              : "Reagrupar con IA"}
        </button>
      </div>

      {feedback && (
        <p className="text-sm text-[var(--muted)]">{feedback}</p>
      )}
      {error && (
        <p className="text-sm text-[var(--bad)]" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-[var(--muted)]">Cargando grupos…</p>
      ) : clusters.length === 0 ? (
        <p className="text-[var(--muted)]">
          No hay grupos todavía. Usa «Reagrupar con IA» cuando haya al menos 5
          reportes similares.
        </p>
      ) : (
        <ul className="flex flex-col gap-6">
          {clusters.map((cluster) => (
            <li
              key={cluster.id}
              className="border-t border-[var(--border)] pt-4"
            >
              <p className="text-base text-[var(--ink)]">
                {cluster.summary ?? "Sin resumen generado."}
              </p>
              <p className="mt-2 text-sm text-[var(--muted)]">
                {cluster.memberCount} afectado
                {cluster.memberCount === 1 ? "" : "s"} ·{" "}
                {formatDateRange(
                  cluster.earliestCreatedAt,
                  cluster.latestCreatedAt,
                )}
              </p>
              <ul className="mt-3 flex flex-col gap-2">
                {cluster.members.map((member) => (
                  <li
                    key={member.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-sm"
                  >
                    <Link
                      to={`/incidents/${member.id}`}
                      className="font-semibold text-[var(--accent-secondary)] hover:underline"
                    >
                      {member.title}
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleRemove(cluster.id, member.id)}
                      disabled={busyClusterId === cluster.id}
                      className="text-sm font-semibold text-[var(--accent)] hover:underline disabled:opacity-60"
                    >
                      Quitar
                    </button>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap items-end gap-2">
                <label className="flex min-w-[12rem] flex-1 flex-col gap-1 text-sm">
                  <span className="text-[var(--muted)]">
                    Añadir incidencia (id)
                  </span>
                  <input
                    type="text"
                    value={addIncidentId[cluster.id] ?? ""}
                    onChange={(event) =>
                      setAddIncidentId((current) => ({
                        ...current,
                        [cluster.id]: event.target.value,
                      }))
                    }
                    placeholder="Identificador de incidencia"
                    className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => void handleAdd(cluster.id)}
                  disabled={
                    busyClusterId === cluster.id ||
                    !(addIncidentId[cluster.id] ?? "").trim()
                  }
                  className="rounded-md bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                >
                  Añadir
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
