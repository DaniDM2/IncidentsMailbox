import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { FormLabel } from "../components/FormLabel";
import { useToast } from "../components/Toast";
import {
  canManageUsers,
  type AuthUser,
  type Role,
} from "../services/auth";
import {
  createUser,
  deleteUser,
  listUsers,
  updateUser,
  type ManagedUser,
} from "../services/users";

type AdminUsersPageProps = {
  user: AuthUser;
};

const roleLabels: Record<Role, string> = {
  CITIZEN: "Ciudadano",
  TECHNICIAN: "Técnico",
  TECH_LEAD: "Jefe técnico",
  ADMIN: "Administrador",
};

const ROLES: Role[] = ["CITIZEN", "TECHNICIAN", "TECH_LEAD", "ADMIN"];

type FormState = {
  email: string;
  name: string;
  password: string;
  role: Role;
};

const emptyForm: FormState = {
  email: "",
  name: "",
  password: "",
  role: "CITIZEN",
};

export function AdminUsersPage({ user }: AdminUsersPageProps) {
  const isAdmin = canManageUsers(user.role);
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { showSuccess } = useToast();

  useEffect(() => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    void listUsers()
      .then((data) => {
        if (!cancelled) {
          setUsers(data);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "No se pudieron cargar usuarios",
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  function startCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setError(null);
  }

  function startEdit(target: ManagedUser) {
    setEditingId(target.id);
    setForm({
      email: target.email,
      name: target.name,
      password: "",
      role: target.role,
    });
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      if (editingId) {
        const payload: {
          email: string;
          name: string;
          role: Role;
          password?: string;
        } = {
          email: form.email,
          name: form.name,
          role: form.role,
        };
        if (form.password) {
          payload.password = form.password;
        }
        const updated = await updateUser(editingId, payload);
        setUsers((prev) =>
          prev.map((u) => (u.id === updated.id ? updated : u)),
        );
        showSuccess("Usuario actualizado correctamente");
      } else {
        const created = await createUser({
          email: form.email,
          name: form.name,
          password: form.password,
          role: form.role,
        });
        setUsers((prev) =>
          [...prev, created].sort((a, b) => a.email.localeCompare(b.email)),
        );
        showSuccess("Usuario creado correctamente");
      }
      startCreate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(target: ManagedUser) {
    if (target.id === user.id) return;
    const ok = window.confirm(
      `¿Eliminar al usuario ${target.email}? Esta acción no se puede deshacer.`,
    );
    if (!ok) return;

    setError(null);
    try {
      await deleteUser(target.id);
      setUsers((prev) => prev.filter((u) => u.id !== target.id));
      if (editingId === target.id) {
        startCreate();
      }
      showSuccess("Usuario eliminado correctamente");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar");
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col px-6 pt-6 pb-16">
      <p className="mb-2 text-sm font-semibold tracking-wide text-[var(--accent)] uppercase">
        Buzon Incidencias MdE
      </p>
      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-4xl font-semibold tracking-tight text-[var(--ink)]">
          Usuarios
        </h1>
        <Link
          to="/"
          className="text-sm font-semibold text-[var(--accent)] hover:underline"
        >
          ← Volver al inicio
        </Link>
      </div>

      {error && (
        <p className="mb-4 text-sm text-[var(--bad)]" role="alert">
          {error}
        </p>
      )}

      <section className="mb-10">
        <h2 className="mb-4 text-lg font-semibold text-[var(--ink)]">
          {editingId ? "Editar usuario" : "Nuevo usuario"}
        </h2>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <FormLabel label="Nombre" required>
            <input
              name="name"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)]"
            />
          </FormLabel>
          <FormLabel label="Email" required>
            <input
              type="email"
              name="email"
              required
              value={form.email}
              onChange={(e) =>
                setForm((f) => ({ ...f, email: e.target.value }))
              }
              className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)]"
            />
          </FormLabel>
          <FormLabel
            label={
              editingId
                ? "Contraseña (dejar vacío para no cambiar)"
                : "Contraseña"
            }
            required={!editingId}
          >
            <input
              type="password"
              name="password"
              required={!editingId}
              value={form.password}
              onChange={(e) =>
                setForm((f) => ({ ...f, password: e.target.value }))
              }
              className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)]"
            />
          </FormLabel>
          <FormLabel label="Rol">
            <select
              name="role"
              value={form.role}
              onChange={(e) =>
                setForm((f) => ({ ...f, role: e.target.value as Role }))
              }
              className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)]"
            >
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {roleLabels[role]}
                </option>
              ))}
            </select>
          </FormLabel>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {submitting
                ? "Guardando…"
                : editingId
                  ? "Guardar cambios"
                  : "Crear usuario"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={startCreate}
                className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2.5 text-sm font-semibold text-[var(--ink)]"
              >
                Cancelar
              </button>
            )}
          </div>
        </form>
      </section>

      <section>
        <h2 className="mb-4 text-lg font-semibold text-[var(--ink)]">
          Listado
        </h2>
        {loading ? (
          <p className="text-[var(--muted)]">Cargando usuarios…</p>
        ) : users.length === 0 ? (
          <p className="text-[var(--muted)]">No hay usuarios.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {users.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] py-3"
              >
                <div>
                  <p className="font-semibold text-[var(--ink)]">{item.name}</p>
                  <p className="text-sm text-[var(--muted)]">
                    {item.email} · {roleLabels[item.role]}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-sm font-semibold text-[var(--ink)]"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(item)}
                    disabled={item.id === user.id}
                    className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-sm font-semibold text-[var(--bad)] disabled:opacity-40"
                  >
                    Eliminar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
