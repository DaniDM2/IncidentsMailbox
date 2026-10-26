import { Link } from "react-router-dom";
import type { PublicNotification } from "../services/notifications";
import { formatDate } from "../pages/incidentLabels";

export type NotificationAction = {
  to: string;
  state?: { autoRecluster: true };
  label: string;
};

export function notificationPrimaryAction(
  notification: PublicNotification,
): NotificationAction {
  if (notification.type === "RECLUSTER_SUGGESTED") {
    return {
      to: "/#clusters",
      state: { autoRecluster: true },
      label: "Reagrupar con IA",
    };
  }
  return {
    to: `/incidents/${notification.incidentId}`,
    label: "Ver incidencia",
  };
}

type NotificationPanelProps = {
  id: string;
  notifications: PublicNotification[];
  loading: boolean;
  error: string | null;
  onClose: () => void;
  onMarkRead: (notification: PublicNotification) => void;
  onMarkAllRead: () => void;
  onViewIncident: (notification: PublicNotification) => void;
};

export function NotificationPanel({
  id,
  notifications,
  loading,
  error,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onViewIncident,
}: NotificationPanelProps) {
  const unreadCount = notifications.filter((item) => !item.readAt).length;

  return (
    <div
      id={id}
      role="dialog"
      aria-label="Notificaciones"
      className="fixed inset-x-3 top-16 z-[1200] flex max-h-[calc(100dvh-4.5rem)] w-auto flex-col overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] shadow-sm sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:max-h-[min(28rem,70vh)] sm:w-[min(22rem,calc(100vw-1.5rem))]"
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
        <h2 className="text-base font-semibold text-[var(--ink)]">
          Notificaciones
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink)] transition hover:bg-[var(--badge)] hover:text-[var(--accent)]"
        >
          <span aria-hidden="true" className="text-lg leading-none">
            ×
          </span>
        </button>
      </div>

      {unreadCount > 0 && (
        <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-[var(--border)] px-4 py-2">
          <span className="text-sm text-[var(--muted)]">
            {unreadCount} sin leer
          </span>
          {unreadCount > 2 && (
            <button
              type="button"
              onClick={() => void onMarkAllRead()}
              className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-sm font-semibold text-[var(--ink)]"
            >
              Marcar todas como leídas
            </button>
          )}
        </div>
      )}

      {error && (
        <p className="shrink-0 px-4 py-2 text-sm text-[var(--bad)]" role="alert">
          {error}
        </p>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-2">
        {loading ? (
          <p className="py-3 text-sm text-[var(--muted)]">
            Cargando notificaciones…
          </p>
        ) : notifications.length === 0 ? (
          <p className="py-3 text-sm text-[var(--muted)]">
            No hay notificaciones.
          </p>
        ) : (
          <ul className="flex flex-col">
            {notifications.map((notification) => {
              const action = notificationPrimaryAction(notification);
              return (
                <li
                  key={notification.id}
                  className={`border-b border-[var(--border)] py-3 last:border-b-0 ${
                    notification.readAt ? "opacity-70" : ""
                  }`}
                >
                  <p className="break-words text-sm font-semibold text-[var(--ink)]">
                    {notification.message}
                  </p>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {formatDate(notification.createdAt)}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Link
                      to={action.to}
                      state={action.state}
                      onClick={() => onViewIncident(notification)}
                      className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-sm font-semibold text-[var(--accent)]"
                    >
                      {action.label}
                    </Link>
                    {!notification.readAt && (
                      <button
                        type="button"
                        onClick={() => void onMarkRead(notification)}
                        className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-sm font-semibold text-[var(--ink)]"
                      >
                        Marcar leída
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
