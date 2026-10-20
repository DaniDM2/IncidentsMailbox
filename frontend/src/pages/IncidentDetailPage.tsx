import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { FormLabel } from "../components/FormLabel";
import { useToast } from "../components/Toast";
import {
  hasElevatedPrivileges,
  isStaff,
  type AuthUser,
} from "../services/auth";
import { listCategories, type IncidentCategory } from "../services/categories";
import {
  addClusterMember,
  listClusters,
  removeClusterMember,
  type PublicIncidentCluster,
} from "../services/clusters";
import {
  createIncidentComment,
  listIncidentComments,
  type PublicIncidentComment,
} from "../services/comments";
import {
  deleteIncident,
  getIncident,
  isIncidentReturnTransition,
  listAssignees,
  updateIncident,
  uploadIncidentAttachment,
  type AssigneeUser,
  type IncidentPriority,
  type IncidentStatus,
  type PublicIncident,
} from "../services/incidents";
import { IncidentMap } from "../components/IncidentMap";
import { IncidentPriorityBadge } from "../components/IncidentPriorityBadge";
import { IncidentStatusBadge } from "../components/IncidentStatusBadge";
import {
  formatDate,
  PRIORITIES,
  priorityLabels,
  STATUSES,
  statusLabels,
  technicianStatusOptions,
} from "./incidentLabels";
import { validateAttachmentFile } from "./incidentAttachments";

type IncidentDetailPageProps = {
  user: AuthUser;
};

type IncidentDetailLocationState = {
  from?: "home";
};

function clusterOptionLabel(cluster: PublicIncidentCluster): string {
  const base = cluster.summary?.trim() || "Grupo sin resumen";
  const short = base.length > 80 ? `${base.slice(0, 77)}…` : base;
  return `${short} (${cluster.memberCount})`;
}

export function IncidentDetailPage({ user }: IncidentDetailPageProps) {
  const { id = "" } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const canManage = isStaff(user.role);
  const isAdmin = hasElevatedPrivileges(user.role);
  const isTechnician = user.role === "TECHNICIAN";
  const [incident, setIncident] = useState<PublicIncident | null>(null);
  const [assignees, setAssignees] = useState<AssigneeUser[]>([]);
  const [categories, setCategories] = useState<IncidentCategory[]>([]);
  const [clusters, setClusters] = useState<PublicIncidentCluster[]>([]);
  const [selectedClusterId, setSelectedClusterId] = useState("");
  const [addingToCluster, setAddingToCluster] = useState(false);
  const [removingFromClusterId, setRemovingFromClusterId] = useState<
    string | null
  >(null);
  const [status, setStatus] = useState<IncidentStatus>("OPEN");
  const [priority, setPriority] = useState<IncidentPriority>("MEDIUM");
  const [assigneeId, setAssigneeId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clustersReloadKey, setClustersReloadKey] = useState(0);
  const [closeClusterDialogOpen, setCloseClusterDialogOpen] = useState(false);
  const [comments, setComments] = useState<PublicIncidentComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsReloadKey, setCommentsReloadKey] = useState(0);
  const [commentBody, setCommentBody] = useState("");
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [returnComment, setReturnComment] = useState("");
  const { showSuccess } = useToast();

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
          setPriority(data.priority ?? "MEDIUM");
          setAssigneeId(data.assigneeId ?? "");
          setCategoryId(data.categoryId ?? "");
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

  useEffect(() => {
    if (!isAdmin) return;

    let cancelled = false;

    void listCategories()
      .then((data) => {
        if (!cancelled) setCategories(data);
      })
      .catch(() => {
        if (!cancelled) setCategories([]);
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin || !id) return;

    let cancelled = false;

    void listClusters()
      .then((items) => {
        if (!cancelled) setClusters(items);
      })
      .catch(() => {
        if (!cancelled) setClusters([]);
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin, id, clustersReloadKey]);

  useEffect(() => {
    if (!canManage || !id) return;

    let cancelled = false;
    setCommentsLoading(true);

    void listIncidentComments(id)
      .then((items) => {
        if (!cancelled) {
          setComments(items);
          setCommentsLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudieron cargar los comentarios",
          );
          setComments([]);
          setCommentsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [canManage, id, commentsReloadKey]);

  async function submitUpdate(closeCluster?: boolean) {
    if (!id || !incident) return;

    setSubmitting(true);
    setError(null);

    try {
      const isSelfAssigning =
        isTechnician &&
        incident.assigneeId === null &&
        assigneeId === user.id;

      const effectiveAssigneeId = assigneeId || null;
      const returning =
        !isSelfAssigning &&
        isIncidentReturnTransition(incident.status, status) &&
        effectiveAssigneeId !== null;

      await updateIncident(
        id,
        isSelfAssigning
          ? { assigneeId: user.id }
          : {
              status,
              priority,
              assigneeId: effectiveAssigneeId,
              ...(isAdmin ? { categoryId: categoryId || null } : {}),
              ...(closeCluster !== undefined ? { closeCluster } : {}),
              ...(returning ? { returnComment: returnComment.trim() } : {}),
            },
      );
      showSuccess("Incidencia actualizada correctamente");
      navigate(-1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar");
    } finally {
      setSubmitting(false);
      setCloseClusterDialogOpen(false);
    }
  }

  async function handleAddComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!id) return;

    const trimmed = commentBody.trim();
    if (!trimmed) {
      setError("El comentario no puede estar vacío");
      return;
    }

    setCommentSubmitting(true);
    setError(null);

    try {
      await createIncidentComment(id, trimmed);
      setCommentBody("");
      showSuccess("Comentario añadido");
      setCommentsReloadKey((key) => key + 1);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo añadir el comentario",
      );
    } finally {
      setCommentSubmitting(false);
    }
  }

  async function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!id || !incident) return;

    const isSelfAssigning =
      isTechnician &&
      incident.assigneeId === null &&
      assigneeId === user.id;

    const belongsToCluster = clusters.some((cluster) =>
      cluster.memberIds.includes(incident.id),
    );
    const closingClustered =
      isAdmin &&
      !isSelfAssigning &&
      status === "CLOSED" &&
      incident.status !== "CLOSED" &&
      belongsToCluster;

    if (closingClustered) {
      setCloseClusterDialogOpen(true);
      return;
    }

    await submitUpdate();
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
    const validationError = validateAttachmentFile(file);
    if (validationError) {
      setError(validationError);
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

  async function handleAddToCluster() {
    if (!id || !selectedClusterId) return;

    setAddingToCluster(true);
    setError(null);

    try {
      await addClusterMember(selectedClusterId, id);
      showSuccess("Incidencia añadida al grupo");
      setSelectedClusterId("");
      setClustersReloadKey((key) => key + 1);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo añadir al grupo",
      );
    } finally {
      setAddingToCluster(false);
    }
  }

  async function handleRemoveFromCluster(clusterId: string) {
    if (!id) return;

    setRemovingFromClusterId(clusterId);
    setError(null);

    try {
      await removeClusterMember(clusterId, id);
      showSuccess("Incidencia quitada del grupo");
      setClustersReloadKey((key) => key + 1);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo quitar del grupo",
      );
    } finally {
      setRemovingFromClusterId(null);
    }
  }

  const cameFromHome =
    (location.state as IncidentDetailLocationState | null)?.from === "home";
  const backPath = cameFromHome || user.role === "CITIZEN" ? "/" : "/incidents";
  const backLabel =
    cameFromHome || user.role === "CITIZEN"
      ? "← Volver al inicio"
      : "← Volver al listado";

  async function handleDelete() {
    if (!id || !incident) return;
    const ok = window.confirm(
      `¿Eliminar la incidencia «${incident.title}»? Esta acción no se puede deshacer.`,
    );
    if (!ok) return;

    setError(null);
    try {
      await deleteIncident(id);
      showSuccess("Incidencia eliminada correctamente");
      navigate(backPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar");
    }
  }

  const canUpload =
    incident !== null &&
    (isAdmin ||
      (user.role === "CITIZEN" &&
        incident.reporterId === user.id &&
        incident.status !== "CLOSED"));
  const showAttachments =
    incident !== null && (canUpload || incident.attachments.length > 0);
  const isAssignedToMe = incident?.assigneeId === user.id;
  const canSelfAssign =
    isTechnician &&
    incident !== null &&
    incident.assigneeId === null &&
    incident.status !== "CLOSED";
  const statusOptions =
    incident === null
      ? []
      : isAdmin
        ? STATUSES
        : technicianStatusOptions(incident.assigneeId, user.id, status);
  const showManageForm =
    incident !== null &&
    (isAdmin ||
      ((canSelfAssign || (isTechnician && isAssignedToMe)) &&
        incident.status !== "CLOSED"));
  const isReturning =
    isAdmin &&
    incident !== null &&
    isIncidentReturnTransition(incident.status, status) &&
    (assigneeId || null) !== null;
  const canAddComment =
    canManage && incident !== null && incident.status !== "CLOSED";
  const canJoinCluster =
    isAdmin &&
    incident !== null &&
    (incident.status === "OPEN" || incident.status === "IN_PROGRESS");
  const availableClusters = canJoinCluster
    ? clusters.filter(
        (cluster) => !cluster.memberIds.includes(incident.id),
      )
    : [];
  const membershipClusters = incident
    ? clusters.filter((cluster) => cluster.memberIds.includes(incident.id))
    : [];

  function handleAssigneeChange(nextAssigneeId: string) {
    setAssigneeId(nextAssigneeId);
    if (nextAssigneeId === "" || incident?.status !== "OPEN") return;

    const assignsTechnician = isTechnician
      ? nextAssigneeId === user.id
      : assignees.find((item) => item.id === nextAssigneeId)?.role ===
        "TECHNICIAN";

    if (assignsTechnician) {
      setStatus("IN_PROGRESS");
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col px-6 pb-16">
      <p className="mb-2 text-sm font-semibold tracking-wide text-[var(--accent)] uppercase">
        Buzon Incidencias MdE
      </p>
      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-4xl font-semibold tracking-tight text-[var(--ink)]">
          Detalle de incidencia
        </h1>
        <Link
          to={backPath}
          className="text-sm font-semibold text-[var(--accent)] hover:underline"
        >
          {backLabel}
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
              <div className="flex flex-wrap items-center gap-2">
                {incident.priority && (
                  <IncidentPriorityBadge priority={incident.priority} />
                )}
                <IncidentStatusBadge status={incident.status} />
              </div>
            </div>
            <p className="mb-4 text-[var(--ink)]">{incident.description}</p>
            <dl className="grid gap-2 text-sm">
              <div>
                <dt className="font-semibold text-[var(--ink)]">Dirección</dt>
                <dd className="text-[var(--muted)]">{incident.address}</dd>
              </div>
              {incident.latitude !== null && incident.longitude !== null && (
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
                <dt className="font-semibold text-[var(--ink)]">Categoría</dt>
                <dd className="text-[var(--muted)]">
                  {incident.categoryName ?? "Sin categoría"}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[var(--ink)]">Creada</dt>
                <dd className="text-[var(--muted)]">
                  {formatDate(incident.createdAt)}
                </dd>
              </div>
            </dl>
            {incident.latitude !== null && incident.longitude !== null && (
              <div className="mt-5">
                <h3 className="mb-3 text-sm font-semibold text-[var(--ink)]">
                  Ubicación
                </h3>
                <IncidentMap
                  mode="view"
                  markers={[
                    {
                      id: incident.id,
                      title: incident.title,
                      latitude: incident.latitude,
                      longitude: incident.longitude,
                    },
                  ]}
                  className="h-64 w-full rounded-md border border-[var(--border)]"
                />
              </div>
            )}
          </section>

          {isAdmin && (
            <section className="mb-8">
              <h2 className="mb-4 text-lg font-semibold text-[var(--ink)]">
                Grupos
              </h2>
              {membershipClusters.length > 0 && (
                <ul className="mb-4 flex flex-col gap-2">
                  {membershipClusters.map((cluster) => (
                    <li
                      key={cluster.id}
                      className="flex flex-wrap items-center justify-between gap-2 text-sm"
                    >
                      <span className="text-[var(--muted)]">
                        {cluster.summary ?? "Grupo sin resumen"}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleRemoveFromCluster(cluster.id)}
                        disabled={removingFromClusterId === cluster.id}
                        className="text-sm font-semibold text-[var(--accent)] hover:underline disabled:opacity-60"
                      >
                        {removingFromClusterId === cluster.id
                          ? "Quitando…"
                          : "Quitar del grupo"}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {canJoinCluster ? (
                availableClusters.length === 0 ? (
                  <p className="text-sm text-[var(--muted)]">
                    {clusters.length === 0
                      ? "No hay grupos todavía. Créalos desde el listado con «Reagrupar con IA»."
                      : "Esta incidencia ya está en todos los grupos disponibles."}
                  </p>
                ) : (
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="min-w-0 flex-1">
                      <FormLabel label="Añadir a un grupo">
                        <select
                          value={selectedClusterId}
                          onChange={(event) =>
                            setSelectedClusterId(event.target.value)
                          }
                          className="w-full rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
                        >
                          <option value="">Selecciona un grupo</option>
                          {availableClusters.map((cluster) => (
                            <option key={cluster.id} value={cluster.id}>
                              {clusterOptionLabel(cluster)}
                            </option>
                          ))}
                        </select>
                      </FormLabel>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleAddToCluster()}
                      disabled={!selectedClusterId || addingToCluster}
                      className="rounded-md bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                    >
                      {addingToCluster ? "Añadiendo…" : "Añadir al grupo"}
                    </button>
                  </div>
                )
              ) : (
                <p className="text-sm text-[var(--muted)]">
                  Solo se pueden añadir incidencias abiertas o en curso a un
                  grupo.
                </p>
              )}
            </section>
          )}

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

          {showManageForm && (
            <section className="mb-8">
              <h2 className="mb-4 text-lg font-semibold text-[var(--ink)]">
                Gestionar
              </h2>
              <form onSubmit={handleUpdate} className="flex flex-col gap-3">
                {statusOptions.length > 0 && (
                  <label className="flex flex-col gap-1.5 text-sm text-[var(--ink)]">
                    Estado
                    <select
                      value={status}
                      onChange={(e) =>
                        setStatus(e.target.value as IncidentStatus)
                      }
                      disabled={statusOptions.length === 1}
                      className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)] disabled:opacity-60"
                    >
                      {statusOptions.map((item) => (
                        <option key={item} value={item}>
                          {statusLabels[item]}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {(isAdmin || (isTechnician && isAssignedToMe)) && (
                  <label className="flex flex-col gap-1.5 text-sm text-[var(--ink)]">
                    Prioridad
                    <select
                      value={priority}
                      onChange={(e) =>
                        setPriority(e.target.value as IncidentPriority)
                      }
                      className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)]"
                    >
                      {PRIORITIES.map((item) => (
                        <option key={item} value={item}>
                          {priorityLabels[item]}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {isAdmin && (
                  <label className="flex flex-col gap-1.5 text-sm text-[var(--ink)]">
                    Categoría
                    <select
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)]"
                    >
                      <option value="">Sin categoría</option>
                      {categories.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {isAdmin && (
                  <label className="flex flex-col gap-1.5 text-sm text-[var(--ink)]">
                    Técnico asignado
                    <select
                      value={assigneeId}
                      onChange={(e) => handleAssigneeChange(e.target.value)}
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
                )}
                {canSelfAssign && (
                  <label className="flex flex-col gap-1.5 text-sm text-[var(--ink)]">
                    Asignarme la incidencia
                    <select
                      value={assigneeId}
                      onChange={(e) => handleAssigneeChange(e.target.value)}
                      className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)]"
                    >
                      <option value="">Sin asignar</option>
                      <option value={user.id}>
                        {user.name} ({user.email})
                      </option>
                    </select>
                  </label>
                )}
                {isReturning && (
                  <FormLabel label="Motivo de devolución" required>
                    <textarea
                      value={returnComment}
                      onChange={(e) => setReturnComment(e.target.value)}
                      required
                      rows={3}
                      maxLength={1000}
                      placeholder="Indica por qué se devuelve la incidencia"
                      className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
                    />
                  </FormLabel>
                )}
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

          {canManage && (
            <section className="mb-8">
              <h2 className="mb-4 text-lg font-semibold text-[var(--ink)]">
                Comentarios
              </h2>
              {commentsLoading ? (
                <p className="mb-4 text-sm text-[var(--muted)]">
                  Cargando comentarios…
                </p>
              ) : comments.length === 0 ? (
                <p className="mb-4 text-sm text-[var(--muted)]">
                  Todavía no hay comentarios.
                </p>
              ) : (
                <ul className="mb-4 flex flex-col gap-3">
                  {comments.map((comment) => (
                    <li
                      key={comment.id}
                      className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-3"
                    >
                      <div className="mb-1 flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-semibold text-[var(--ink)]">
                          {comment.authorName}
                        </span>
                        <span className="text-[var(--muted)]">
                          {formatDate(comment.createdAt)}
                        </span>
                        {comment.kind === "RETURN" && (
                          <span className="rounded-md bg-[var(--badge)] px-2 py-0.5 text-xs font-semibold text-[var(--ink)]">
                            Devolución
                          </span>
                        )}
                      </div>
                      <p className="whitespace-pre-wrap text-sm text-[var(--ink)]">
                        {comment.body}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              {canAddComment ? (
                <form
                  onSubmit={(event) => void handleAddComment(event)}
                  className="flex flex-col gap-3"
                >
                  <FormLabel label="Nuevo comentario" required>
                    <textarea
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                      required
                      rows={3}
                      maxLength={1000}
                      className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
                    />
                  </FormLabel>
                  <button
                    type="submit"
                    disabled={commentSubmitting}
                    className="w-fit rounded-md bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    {commentSubmitting ? "Enviando…" : "Añadir comentario"}
                  </button>
                </form>
              ) : (
                <p className="text-sm text-[var(--muted)]">
                  No se pueden añadir comentarios en incidencias cerradas.
                </p>
              )}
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

      {closeClusterDialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--ink)]/40 px-4"
          role="presentation"
          onClick={() => {
            if (!submitting) setCloseClusterDialogOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="close-cluster-title"
            className="w-full max-w-md rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] p-5 shadow-lg"
            onClick={(event) => event.stopPropagation()}
          >
            <h2
              id="close-cluster-title"
              className="text-lg font-semibold text-[var(--ink)]"
            >
              Esta incidencia pertenece a un grupo
            </h2>
            <p className="mt-2 text-sm text-[var(--muted)]">
              ¿Quieres cerrar también el resto de incidencias del grupo y
              eliminar el agrupamiento? Si cierras solo esta, se quitará del
              grupo.
            </p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setCloseClusterDialogOpen(false)}
                className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2 text-sm font-semibold text-[var(--ink)] disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void submitUpdate(false)}
                className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2 text-sm font-semibold text-[var(--ink)] disabled:opacity-60"
              >
                Solo esta
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void submitUpdate(true)}
                className="rounded-md bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                Todo el grupo
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
