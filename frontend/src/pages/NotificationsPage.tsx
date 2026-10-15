import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type PublicNotification,
} from "../services/notifications";
import { notifyNotificationsChanged } from "../services/notificationsEvents";
import { formatDate } from "./incidentLabels";

export function NotificationsPage() {
  const [notifications, setNotifications] = useState<PublicNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    void listNotifications()
      .then((data) => {
        if (!cancelled) {
          setNotifications(data);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudieron cargar las notificaciones",
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleMarkRead(notification: PublicNotification) {
    if (notification.readAt) return;

    setError(null);
    try {
      const updated = await markNotificationRead(notification.id);
      setNotifications((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      notifyNotificationsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo marcar");
    }
  }

  async function handleMarkAllRead() {
    setError(null);
    try {
      await markAllNotificationsRead();
      setNotifications((prev) =>
        prev.map((item) => ({
          ...item,
          readAt: item.readAt ?? new Date().toISOString(),
        })),
      );
      notifyNotificationsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo marcar");
    }
  }

  const unreadCount = notifications.filter((item) => !item.readAt).length;

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col px-6 py-16">
      <p className="mb-2 text-sm font-semibold tracking-wide text-[var(--accent)] uppercase">
        Buzon Incidencias MdE
      </p>
      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-4xl font-semibold tracking-tight text-[var(--ink)]">
          Notificaciones
        </h1>
        <Link
          to="/"
          className="text-sm font-semibold text-[var(--accent)] hover:underline"
        >
          ← Volver al inicio
        </Link>
      </div>

      {unreadCount > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <span className="text-sm text-[var(--muted)]">
            {unreadCount} sin leer
          </span>
          <button
            type="button"
            onClick={() => void handleMarkAllRead()}
            className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-sm font-semibold text-[var(--ink)]"
          >
            Marcar todas como leídas
          </button>
        </div>
      )}

      {error && (
        <p className="mb-4 text-sm text-[var(--bad)]" role="alert">
          {error}
        </p>
      )}

      <section>
        {loading ? (
          <p className="text-[var(--muted)]">Cargando notificaciones…</p>
        ) : notifications.length === 0 ? (
          <p className="text-[var(--muted)]">No hay notificaciones.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {notifications.map((notification) => (
              <li
                key={notification.id}
                className={`border-b border-[var(--border)] py-3 ${
                  notification.readAt ? "opacity-70" : ""
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[var(--ink)]">
                      {notification.message}
                    </p>
                    <p className="mt-1 text-sm text-[var(--muted)]">
                      {formatDate(notification.createdAt)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Link
                      to={`/incidents/${notification.incidentId}`}
                      onClick={() => void handleMarkRead(notification)}
                      className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-sm font-semibold text-[var(--accent)]"
                    >
                      Ver incidencia
                    </Link>
                    {!notification.readAt && (
                      <button
                        type="button"
                        onClick={() => void handleMarkRead(notification)}
                        className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-sm font-semibold text-[var(--ink)]"
                      >
                        Marcar leída
                      </button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
