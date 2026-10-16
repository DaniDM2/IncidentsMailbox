import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  listClusters,
  pollClusterJob,
  reclusterIncidents,
  removeClusterMember,
  type PublicIncidentCluster,
} from "../services/clusters";

type IncidentClustersSectionProps = {
  selectedIncidentIds?: string[];
  showReclusterAction?: boolean;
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

export function formatReclusterFeedback(
  created: number,
  attached: number,
): string {
  const parts: string[] = [];
  if (created > 0) {
    parts.push(
      `${created} grupo${created === 1 ? "" : "s"} nuevo${created === 1 ? "" : "s"}`,
    );
  }
  if (attached > 0) {
    parts.push(
      `${attached} incidencia${attached === 1 ? "" : "s"} unida${attached === 1 ? "" : "s"} a existentes`,
    );
  }
  if (parts.length === 0) {
    return "Reagrupado completado: sin cambios (sin adjuntos ni grupos nuevos ≥5).";
  }
  return `Reagrupado completado: ${parts.join(", ")}.`;
}

export function IncidentClustersSection({
  selectedIncidentIds = [],
  showReclusterAction = true,
}: IncidentClustersSectionProps) {
  const [clusters, setClusters] = useState<PublicIncidentCluster[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [feedbackTone, setFeedbackTone] = useState<"info" | "error">("info");
  const [reclustering, setReclustering] = useState(false);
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
    setFeedbackTone("info");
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
        setFeedbackTone("error");
        setFeedback(done.error ?? "El reagrupado falló");
      } else {
        const created = done.result?.created ?? 0;
        const attached = done.result?.attached ?? 0;
        setFeedbackTone("info");
        setFeedback(formatReclusterFeedback(created, attached));
        reload();
      }
    } catch (err) {
      setFeedbackTone("error");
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

  return (
    <section className="mt-8 flex flex-col gap-4" aria-labelledby="clusters-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2
            id="clusters-heading"
            className="text-lg font-semibold text-[var(--ink)]"
          >
            Resumen de grupos
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Agrupaciones de incidencias abiertas relacionadas.
            Para añadir una incidencia a un grupo, usa el detalle de la
            incidencia.
          </p>
        </div>
        {showReclusterAction && (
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
        )}
      </div>

      {feedback && (
        <p
          className={
            feedbackTone === "error"
              ? "text-sm text-[var(--bad)]"
              : "text-sm text-[var(--muted)]"
          }
          role={feedbackTone === "error" ? "alert" : undefined}
        >
          {feedback}
        </p>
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
          {showReclusterAction
            ? "No hay grupos todavía. Usa «Reagrupar con IA» cuando haya al menos 5 reportes similares."
            : "No hay grupos todavía."}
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
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
