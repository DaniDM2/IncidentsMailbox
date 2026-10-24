import { useState, type FormEvent } from "react";
import type { AuthUser } from "../services/auth";
import { login } from "../services/auth";

type LoginPageProps = {
  onLoggedIn: (user: AuthUser) => void;
};

type DemoUser = {
  roleLabel: string;
  email: string;
  password: string;
};

const DEMO_USERS: DemoUser[] = [
  {
    roleLabel: "Ciudadano",
    email: "ciudadano@ciudadano.com",
    password: "ciudadano123",
  },
  {
    roleLabel: "Técnico",
    email: "tecnico@tecnico.com",
    password: "tecnico123",
  },
  {
    roleLabel: "Jefe técnico",
    email: "jefe@jefe.com",
    password: "jefe123",
  },
  {
    roleLabel: "Administrador",
    email: "admin@admin.com",
    password: "admin123",
  },
];

export function LoginPage({ onLoggedIn }: LoginPageProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const showDemoCredentials =
    import.meta.env.VITE_SHOW_DEMO_CREDENTIALS === "true";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const user = await login(email, password);
      onLoggedIn(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo iniciar sesión");
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemoUser(user: DemoUser) {
    setEmail(user.email);
    setPassword(user.password);
    setError(null);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-16">
      <p className="mb-2 text-sm font-semibold tracking-wide text-[var(--accent)] uppercase">
        Buzon Incidencias MdE
      </p>
      <h1 className="mb-3 text-4xl font-semibold tracking-tight text-[var(--ink)]">
        Iniciar sesión
      </h1>
      <p className="mb-10 text-base text-[var(--muted)]">
        Accede como ciudadano, técnico, jefe técnico o administrador.
      </p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-sm text-[var(--ink)]">
          Email
          <input
            type="email"
            name="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)]"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-sm text-[var(--ink)]">
          Contraseña
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-base outline-none focus:border-[var(--accent)]"
          />
        </label>

        {error && (
          <p className="text-sm text-[var(--bad)]" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="mt-2 rounded-md bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {submitting ? "Entrando…" : "Entrar"}
        </button>
      </form>

      {showDemoCredentials && (
        <div className="mt-8 border-t border-[var(--border)] pt-6">
          <button
            type="button"
            aria-expanded={demoOpen}
            onClick={() => setDemoOpen((open) => !open)}
            className="flex w-full items-center justify-between gap-3 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-3 text-left text-sm font-semibold text-[var(--ink)] transition hover:border-[var(--accent)]"
          >
            Usuarios de prueba
            <svg
              data-demo-chevron
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="currentColor"
              className={`h-4 w-4 shrink-0 text-[var(--muted)] transition-transform ${demoOpen ? "rotate-180" : ""}`}
            >
              <path
                fillRule="evenodd"
                d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 10.94l3.71-3.71a.75.75 0 1 1 1.06 1.06l-4.24 4.24a.75.75 0 0 1-1.06 0L5.21 8.29a.75.75 0 0 1 .02-1.08Z"
                clipRule="evenodd"
              />
            </svg>
          </button>

          {demoOpen && (
            <ul className="mt-3 flex flex-col gap-2">
              {DEMO_USERS.map((demoUser) => (
                <li key={demoUser.email}>
                  <button
                    type="button"
                    onClick={() => fillDemoUser(demoUser)}
                    className="w-full rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-3 text-left transition hover:border-[var(--accent)]"
                    aria-label={`Usar ${demoUser.roleLabel}`}
                  >
                    <span className="block text-sm font-semibold text-[var(--ink)]">
                      {demoUser.roleLabel}
                    </span>
                    <span className="mt-1 block text-sm text-[var(--muted)]">
                      {demoUser.email} · {demoUser.password}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </main>
  );
}
