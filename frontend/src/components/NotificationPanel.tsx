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
      className="absolute right-0 z-[1200] mt-2 w-[min(22rem,calc(100vw-1.5rem))] rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] shadow-sm"
    >
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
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
        <div className="flex flex-wrap items-center gap-3 border-b border-[var(--border)] px-4 py-2">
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
        <p className="px-4 py-2 text-sm text-[var(--bad)]" role="alert">
          {error}
        </p>
      )}

      <div className="max-h-[min(24rem,70vh)] overflow-y-auto px-4 py-2">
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
                  <p className="text-sm font-semibold text-[var(--ink)]">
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
