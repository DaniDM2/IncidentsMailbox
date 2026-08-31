import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { AuthUser } from "../services/auth";
import {
  deleteIncident,
  getIncident,
  listAssignees,
  updateIncident,
  uploadIncidentAttachment,
  type AssigneeUser,
  type IncidentStatus,
  type PublicIncident,
} from "../services/incidents";
import { formatDate, STATUSES, statusLabels } from "./incidentLabels";

type IncidentDetailPageProps = {
  user: AuthUser;
};

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

export function IncidentDetailPage({ user }: IncidentDetailPageProps) {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const canManage = user.role === "TECHNICIAN" || user.role === "ADMIN";
  const isAdmin = user.role === "ADMIN";
  const [incident, setIncident] = useState<PublicIncident | null>(null);
  const [assignees, setAssignees] = useState<AssigneeUser[]>([]);
  const [status, setStatus] = useState<IncidentStatus>("OPEN");
  const [assigneeId, setAssigneeId] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    void getIncident(id)
      .then((data) => {
        if (!cancelled) {
          setIncident(data);
          setStatus(data.status);
          setAssigneeId(data.assigneeId ?? "");
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudo cargar la incidencia",
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!canManage) return;

    let cancelled = false;

    void listAssignees()
      .then((data) => {
        if (!cancelled) setAssignees(data);
      })
      .catch(() => {
        if (!cancelled) setAssignees([]);
      });

    return () => {
      cancelled = true;
    };
  }, [canManage]);

  async function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!id) return;

    setSubmitting(true);
    setError(null);

    try {
      const updated = await updateIncident(id, {
        status,
        assigneeId: assigneeId || null,
      });
      setIncident(updated);
      setStatus(updated.status);
      setAssigneeId(updated.assigneeId ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!id || !incident) return;

    const form = event.currentTarget;
    const fileInput = form.elements.namedItem("attachment") as HTMLInputElement;
    const file = fileInput.files?.[0];
    if (!file) {
      setError("Selecciona una foto para subir");
      return;
    }
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setError("Solo se permiten imágenes JPEG, PNG o WebP");
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setError("La imagen no puede superar 5 MB");
      return;
    }

    setUploading(true);
    setError(null);

    try {
      await uploadIncidentAttachment(id, file);
      const refreshed = await getIncident(id);
      setIncident(refreshed);
      form.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo subir la foto");
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete() {
    if (!id || !incident) return;
    const ok = window.confirm(
      `¿Eliminar la incidencia «${incident.title}»? Esta acción no se puede deshacer.`,
    );
    if (!ok) return;

    setError(null);
    try {
      await deleteIncident(id);
      navigate("/incidents");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar");
    }
  }

  const canUpload =
    incident !== null &&
    (user.role === "ADMIN" ||
      (user.role === "CITIZEN" && incident.reporterId === user.id));
  const showAttachments =
    incident !== null && (canUpload || incident.attachments.length > 0);

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col px-6 py-16">
      <p className="mb-2 text-sm font-semibold tracking-wide text-[var(--accent)] uppercase">
        Vivir Miranda · Mailbox
      </p>
      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-4xl font-semibold tracking-tight text-[var(--ink)]">
          Detalle de incidencia
        </h1>
        <Link
          to="/incidents"
          className="text-sm font-semibold text-[var(--accent)] hover:underline"
        >
          ← Volver al listado
        </Link>
      </div>

      {error && (
        <p className="mb-4 text-sm text-[var(--bad)]" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-[var(--muted)]">Cargando incidencia…</p>
      ) : !incident ? (
        <p className="text-[var(--muted)]">Incidencia no encontrada.</p>
      ) : (
        <>
          <section className="mb-8 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-2xl font-semibold text-[var(--ink)]">
                {incident.title}
              </h2>
              <span className="rounded-full bg-[var(--badge)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink)]">
                {statusLabels[incident.status]}
              </span>
            </div>
            <p className="mb-4 text-[var(--ink)]">{incident.description}</p>
            <dl className="grid gap-2 text-sm">
              <div>
                <dt className="font-semibold text-[var(--ink)]">Dirección</dt>
                <dd className="text-[var(--muted)]">{incident.address}</dd>
              </div>
              {(incident.latitude !== null || incident.longitude !== null) && (
                <div>
                  <dt className="font-semibold text-[var(--ink)]">
                    Coordenadas
                  </dt>
                  <dd className="text-[var(--muted)]">
                    {incident.latitude}, {incident.longitude}
                  </dd>
                </div>
              )}
              <div>
                <dt className="font-semibold text-[var(--ink)]">Creada</dt>
                <dd className="text-[var(--muted)]">
                  {formatDate(incident.createdAt)}
                </dd>
              </div>
            </dl>
          </section>

          {showAttachments && (
            <section className="mb-8">
              <h2 className="mb-4 text-lg font-semibold text-[var(--ink)]">
                Adjuntos
              </h2>
              {incident.attachments.length > 0 ? (
                <ul className="mb-4 flex flex-col gap-1">
                  {incident.attachments.map((attachment) => (
                    <li key={attachment.id}>
                      <a
                        href={attachment.url}
                        className="text-sm font-semibold text-[var(--accent)] hover:underline"
                      >
                        {attachment.fileName}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mb-4 text-sm text-[var(--muted)]">
                  Todavía no hay fotos adjuntas.
                </p>
              )}
              {canUpload && (
                <form
                  onSubmit={(event) => void handleUpload(event)}
                  className="flex flex-col gap-3"
                >
                  <label className="flex flex-col gap-1.5 text-sm text-[var(--ink)]">
                    Foto
                    <input
                      type="file"
                      name="attachment"
                      accept="image/jpeg,image/png,image/webp"
                      className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
                    />
                  </label>
                  <p className="text-sm text-[var(--muted)]">
                    JPEG, PNG o WebP. Máximo 5 MB.
                  </p>
                  <button
                    type="submit"
                    disabled={uploading}
                    className="w-fit rounded-md bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    {uploading ? "Subiendo…" : "Subir foto"}
                  </button>
                </form>
              )}
            </section>
          )}

          {canManage && (
            <section className="mb-8">
              <h2 className="mb-4 text-lg font-semibold text-[var(--ink)]">
                Gestionar
              </h2>
              <form onSubmit={handleUpdate} className="flex flex-col gap-3">
                <label className="flex flex-col gap-1.5 text-sm text-[var(--ink)]">
                  Estado
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as IncidentStatus)
                    }
                    className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)]"
                  >
                    {STATUSES.map((item) => (
                      <option key={item} value={item}>
                        {statusLabels[item]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1.5 text-sm text-[var(--ink)]">
                  Técnico asignado
                  <select
                    value={assigneeId}
                    onChange={(e) => setAssigneeId(e.target.value)}
                    className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)]"
                  >
                    <option value="">Sin asignar</option>
                    {assignees.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} ({item.email})
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-2 w-fit rounded-md bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {submitting ? "Guardando…" : "Guardar cambios"}
                </button>
              </form>
            </section>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => void handleDelete()}
              className="w-fit rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2.5 text-sm font-semibold text-[var(--bad)]"
            >
              Eliminar incidencia
            </button>
          )}
        </>
      )}
    </main>
  );
}
