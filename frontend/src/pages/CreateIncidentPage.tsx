import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import type { AuthUser } from "../services/auth";
import {
  createIncident,
  listAssignees,
  uploadIncidentAttachment,
  type AssigneeUser,
} from "../services/incidents";
import { listUsers, type ManagedUser } from "../services/users";
import { validateAttachmentFile } from "./incidentAttachments";

type CreateIncidentPageProps = {
  user: AuthUser;
};

type FormState = {
  title: string;
  description: string;
  address: string;
  latitude: string;
  longitude: string;
  reporterId: string;
  assigneeId: string;
};

const emptyForm: FormState = {
  title: "",
  description: "",
  address: "",
  latitude: "",
  longitude: "",
  reporterId: "",
  assigneeId: "",
};

export function CreateIncidentPage({ user }: CreateIncidentPageProps) {
  const navigate = useNavigate();
  const isAdmin = user.role === "ADMIN";
  const canCreate = user.role === "CITIZEN" || isAdmin;
  const [form, setForm] = useState<FormState>(emptyForm);
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [assignees, setAssignees] = useState<AssigneeUser[]>([]);
  const [photos, setPhotos] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAdmin) return;

    let cancelled = false;

    void Promise.all([listUsers(), listAssignees()])
      .then(([userList, assigneeList]) => {
        if (!cancelled) {
          setUsers(userList);
          setAssignees(assigneeList);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudieron cargar los usuarios",
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  if (!canCreate) {
    return <Navigate to={user.role === "CITIZEN" ? "/" : "/incidents"} replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    const latitude = form.latitude.trim();
    const longitude = form.longitude.trim();
    const hasLat = latitude !== "";
    const hasLng = longitude !== "";

    if (hasLat !== hasLng) {
      setError("Latitud y longitud deben indicarse juntas o dejarse vacías");
      setSubmitting(false);
      return;
    }

    for (const file of photos) {
      const validationError = validateAttachmentFile(file);
      if (validationError) {
        setError(validationError);
        setSubmitting(false);
        return;
      }
    }

    try {
      const created = await createIncident({
        title: form.title,
        description: form.description,
        address: form.address,
        latitude: hasLat ? Number(latitude) : null,
        longitude: hasLng ? Number(longitude) : null,
        ...(isAdmin && form.reporterId ? { reporterId: form.reporterId } : {}),
        ...(isAdmin && form.assigneeId ? { assigneeId: form.assigneeId } : {}),
      });

      for (const file of photos) {
        await uploadIncidentAttachment(created.id, file);
      }

      navigate(user.role === "CITIZEN" ? "/" : "/incidents");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear");
    } finally {
      setSubmitting(false);
    }
  }

  const backPath = user.role === "CITIZEN" ? "/" : "/incidents";
  const backLabel =
    user.role === "CITIZEN" ? "← Volver al inicio" : "← Volver al listado";

  function handlePhotosChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files;
    setPhotos(selected ? Array.from(selected) : []);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col px-6 py-16">
      <p className="mb-2 text-sm font-semibold tracking-wide text-[var(--accent)] uppercase">
        Vivir Miranda · Mailbox
      </p>
      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-4xl font-semibold tracking-tight text-[var(--ink)]">
          Nueva incidencia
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

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5 text-sm text-[var(--ink)]">
          Título
          <input
            required
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)]"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm text-[var(--ink)]">
          Descripción
          <textarea
            required
            rows={4}
            value={form.description}
            onChange={(e) =>
              setForm((f) => ({ ...f, description: e.target.value }))
            }
            className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)]"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm text-[var(--ink)]">
          Dirección
          <input
            required
            value={form.address}
            onChange={(e) =>
              setForm((f) => ({ ...f, address: e.target.value }))
            }
            className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)]"
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm text-[var(--ink)]">
            Latitud (opcional)
            <input
              type="number"
              step="any"
              value={form.latitude}
              onChange={(e) =>
                setForm((f) => ({ ...f, latitude: e.target.value }))
              }
              className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)]"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm text-[var(--ink)]">
            Longitud (opcional)
            <input
              type="number"
              step="any"
              value={form.longitude}
              onChange={(e) =>
                setForm((f) => ({ ...f, longitude: e.target.value }))
              }
              className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)]"
            />
          </label>
        </div>

        <div className="flex flex-col gap-1.5 text-sm text-[var(--ink)]">
          <label htmlFor="incident-photos">Fotos (opcional)</label>
          <input
            id="incident-photos"
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={handlePhotosChange}
            className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
          />
          <p className="text-sm text-[var(--muted)]">
            JPEG, PNG o WebP. Máximo 5 MB por imagen.
          </p>
          {photos.length > 0 && (
            <ul className="mt-1 flex flex-col gap-1 text-sm text-[var(--muted)]">
              {photos.map((file) => (
                <li key={`${file.name}-${file.size}`}>{file.name}</li>
              ))}
            </ul>
          )}
        </div>

        {isAdmin && (
          <>
            <label className="flex flex-col gap-1.5 text-sm text-[var(--ink)]">
              Reportador (opcional)
              <select
                value={form.reporterId}
                onChange={(e) =>
                  setForm((f) => ({ ...f, reporterId: e.target.value }))
                }
                className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)]"
              >
                <option value="">Yo (admin)</option>
                {users.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.email})
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm text-[var(--ink)]">
              Técnico asignado (opcional)
              <select
                value={form.assigneeId}
                onChange={(e) =>
                  setForm((f) => ({ ...f, assigneeId: e.target.value }))
                }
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
          </>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="mt-2 rounded-md bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {submitting ? "Creando…" : "Crear incidencia"}
        </button>
      </form>
    </main>
  );
}
