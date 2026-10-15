import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthenticatedLayout } from "./components/AuthenticatedLayout";
import { ToastProvider } from "./components/Toast";
import { AdminUsersPage } from "./pages/AdminUsersPage";
import { CreateIncidentPage } from "./pages/CreateIncidentPage";
import { HomePage } from "./pages/HomePage";
import { IncidentDetailPage } from "./pages/IncidentDetailPage";
import { IncidentsPage } from "./pages/IncidentsPage";
import { LoginPage } from "./pages/LoginPage";
import { NotificationsPage } from "./pages/NotificationsPage";
import { fetchMe, type AuthUser } from "./services/auth";

type SessionState =
  | { kind: "loading" }
  | { kind: "anonymous" }
  | { kind: "authenticated"; user: AuthUser }
  | { kind: "error"; message: string };

function AuthenticatedApp({
  user,
  onLoggedOut,
}: {
  user: AuthUser;
  onLoggedOut: () => void;
}) {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route
            element={
              <AuthenticatedLayout user={user} onLoggedOut={onLoggedOut} />
            }
          >
            <Route path="/" element={<HomePage user={user} />} />
            <Route
              path="/admin/users"
              element={<AdminUsersPage user={user} />}
            />
            <Route path="/incidents" element={<IncidentsPage user={user} />} />
            <Route
              path="/incidents/new"
              element={<CreateIncidentPage user={user} />}
            />
            <Route
              path="/incidents/:id"
              element={<IncidentDetailPage user={user} />}
            />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}

function App() {
  const [session, setSession] = useState<SessionState>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;

    void fetchMe()
      .then((user) => {
        if (cancelled) return;
        setSession(
          user
            ? { kind: "authenticated", user }
            : { kind: "anonymous" },
        );
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setSession({
            kind: "error",
            message:
              error instanceof Error
                ? error.message
                : "No se pudo comprobar la sesión",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (session.kind === "loading") {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-16">
        <p className="text-[var(--muted)]">Cargando sesión…</p>
      </main>
    );
  }

  if (session.kind === "error") {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-16">
        <p className="text-[var(--bad)]">{session.message}</p>
      </main>
    );
  }

  if (session.kind === "anonymous") {
    return (
      <LoginPage
        onLoggedIn={(user) => setSession({ kind: "authenticated", user })}
      />
    );
  }

  return (
    <AuthenticatedApp
      user={session.user}
      onLoggedOut={() => setSession({ kind: "anonymous" })}
    />
  );
}

export default App;
