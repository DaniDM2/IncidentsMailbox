import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { AddressAutocomplete } from "../components/AddressAutocomplete";
import { FormLabel } from "../components/FormLabel";
import { IncidentMap } from "../components/IncidentMap";
import { useToast } from "../components/Toast";
import {
  canManageUsers,
  hasElevatedPrivileges,
  type AuthUser,
} from "../services/auth";
import { reverseGeocode, type GeocodedAddress } from "../services/geocode";
import {
  createIncident,
  listAssignees,
  uploadIncidentAttachment,
  type AssigneeUser,
} from "../services/incidents";
import { listUsers, type ManagedUser } from "../services/users";
import { validateAttachmentFile } from "./incidentAttachments";
import { isWithinMirandaBounds } from "./mirandaMap";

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
  const isElevated = hasElevatedPrivileges(user.role);
  const canPickReporter = canManageUsers(user.role);
  const canCreate = user.role === "CITIZEN" || isElevated;
  const [form, setForm] = useState<FormState>(emptyForm);
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [assignees, setAssignees] = useState<AssigneeUser[]>([]);
  const [photos, setPhotos] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reverseAbortRef = useRef<AbortController | null>(null);
  const { showSuccess } = useToast();

  useEffect(() => {
    return () => {
      reverseAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!isElevated) return;

    let cancelled = false;

    void Promise.all([
      canPickReporter ? listUsers() : Promise.resolve([] as ManagedUser[]),
      listAssignees(),
    ])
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
  }, [isElevated, canPickReporter]);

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

    if (hasLat && hasLng) {
      const lat = Number(latitude);
      const lng = Number(longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        setError("Latitud y longitud deben ser números válidos");
        setSubmitting(false);
        return;
      }
      if (!isWithinMirandaBounds(lat, lng)) {
        setError(
          "Las coordenadas deben estar dentro del término de Miranda de Ebro",
        );
        setSubmitting(false);
        return;
      }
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
        ...(canPickReporter && form.reporterId
          ? { reporterId: form.reporterId }
          : {}),
        ...(isElevated && form.assigneeId
          ? { assigneeId: form.assigneeId }
          : {}),
      });

      for (const file of photos) {
        await uploadIncidentAttachment(created.id, file);
      }

      showSuccess("Incidencia creada correctamente");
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

  function handleAddressSelect(suggestion: GeocodedAddress) {
    setForm((f) => ({
      ...f,
      address: suggestion.label,
      latitude: String(suggestion.latitude),
      longitude: String(suggestion.longitude),
    }));
  }

  function handleClearPin() {
    reverseAbortRef.current?.abort();
    setForm((f) => ({
      ...f,
      address: "",
      latitude: "",
      longitude: "",
    }));
  }

  const hasMapPin =
    form.latitude.trim() !== "" &&
    form.longitude.trim() !== "" &&
    Number.isFinite(Number(form.latitude)) &&
    Number.isFinite(Number(form.longitude));

  function handleMapPick(latitude: number, longitude: number) {
    const shouldFillAddress = form.address.trim() === "";

    setForm((f) => ({
      ...f,
      latitude: String(latitude),
      longitude: String(longitude),
    }));

    if (!shouldFillAddress) {
      return;
    }

    reverseAbortRef.current?.abort();
    const controller = new AbortController();
    reverseAbortRef.current = controller;

    void reverseGeocode(latitude, longitude, controller.signal)
      .then((result) => {
        if (controller.signal.aborted || !result) return;
        setForm((current) => {
          if (current.address.trim() !== "") {
            return current;
          }
          return { ...current, address: result.label };
        });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
      });
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col px-6 pb-16">
      <p className="mb-2 text-sm font-semibold tracking-wide text-[var(--accent)] uppercase">
        Buzon Incidencias MdE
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
        <FormLabel label="Título" required>
          <input
            required
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)]"
          />
        </FormLabel>
        <FormLabel label="Descripción" required>
          <textarea
            required
            rows={4}
            value={form.description}
            onChange={(e) =>
              setForm((f) => ({ ...f, description: e.target.value }))
            }
            className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)]"
          />
        </FormLabel>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-[var(--ink)]">
            Ubicación en el mapa{" "}
            <span className="font-normal text-[var(--muted)]">(opcional)</span>
          </p>
          <p className="text-sm text-[var(--muted)]">
            Haz clic en el mapa para indicar el punto. Si la dirección está
            vacía, se rellenará automáticamente desde el mapa.
          </p>
          <IncidentMap
            mode="pick"
            selected={
              form.latitude !== "" &&
              form.longitude !== "" &&
              Number.isFinite(Number(form.latitude)) &&
              Number.isFinite(Number(form.longitude))
                ? {
                    latitude: Number(form.latitude),
                    longitude: Number(form.longitude),
                  }
                : null
            }
            onPick={handleMapPick}
          />
        </div>

        {isElevated && (
          <div className="grid gap-3 sm:grid-cols-2">
            <FormLabel label="Latitud (opcional)">
              <input
                type="number"
                step="any"
                value={form.latitude}
                onChange={(e) =>
                  setForm((f) => ({ ...f, latitude: e.target.value }))
                }
                className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)]"
              />
            </FormLabel>
            <FormLabel label="Longitud (opcional)">
              <input
                type="number"
                step="any"
                value={form.longitude}
                onChange={(e) =>
                  setForm((f) => ({ ...f, longitude: e.target.value }))
                }
                className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)]"
              />
            </FormLabel>
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <FormLabel label="Dirección" required>
              <AddressAutocomplete
                required
                value={form.address}
                onChange={(address) => setForm((f) => ({ ...f, address }))}
                onSelect={handleAddressSelect}
              />
            </FormLabel>
          </div>
          {hasMapPin && (
            <button
              type="button"
              onClick={handleClearPin}
              className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2 text-sm font-semibold text-[var(--ink)] sm:mb-0"
            >
              Quitar ubicación
            </button>
          )}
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

        {isElevated && (
          <>
            {canPickReporter && (
              <FormLabel label="Reportador (opcional)">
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
              </FormLabel>
            )}
            <FormLabel label="Técnico asignado (opcional)">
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
            </FormLabel>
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
