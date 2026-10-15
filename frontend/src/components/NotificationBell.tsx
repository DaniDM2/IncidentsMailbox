import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type PublicNotification,
} from "../services/notifications";
import {
  NOTIFICATIONS_CHANGED_EVENT,
  notifyNotificationsChanged,
} from "../services/notificationsEvents";
import { NotificationPanel } from "./NotificationPanel";

const REFRESH_MS = 30_000;

export function NotificationBell() {
  const panelId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<PublicNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshUnreadCount = useCallback(() => {
    void listNotifications()
      .then((items) => {
        setUnreadCount(items.filter((item) => !item.readAt).length);
      })
      .catch(() => {
        setUnreadCount(0);
      });
  }, []);

  const loadPanel = useCallback(() => {
    setLoading(true);
    setError(null);
    void listNotifications()
      .then((data) => {
        setNotifications(data);
        setUnreadCount(data.filter((item) => !item.readAt).length);
        setLoading(false);
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error
            ? err.message
            : "No se pudieron cargar las notificaciones",
        );
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    refreshUnreadCount();

    const intervalId = window.setInterval(refreshUnreadCount, REFRESH_MS);
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshUnreadCount();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, refreshUnreadCount);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener(
        NOTIFICATIONS_CHANGED_EVENT,
        refreshUnreadCount,
      );
    };
  }, [refreshUnreadCount]);

  useEffect(() => {
    if (!open) return;

    loadPanel();

    function handlePointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (containerRef.current?.contains(target)) return;
      setOpen(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, loadPanel]);

  async function handleMarkRead(notification: PublicNotification) {
    if (notification.readAt) return;

    setError(null);
    try {
      const updated = await markNotificationRead(notification.id);
      setNotifications((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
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
      setUnreadCount(0);
      notifyNotificationsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo marcar");
    }
  }

  function handleViewIncident(notification: PublicNotification) {
    if (!notification.readAt) {
      void handleMarkRead(notification);
    }
    setOpen(false);
  }

  const label =
    unreadCount > 0
      ? `${unreadCount} notificaciones sin leer`
      : "Notificaciones";

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((prev) => !prev)}
        className="relative inline-flex h-10 w-10 items-center justify-center text-[var(--ink)] cursor-pointer transition hover:text-[var(--accent)]"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
          aria-hidden="true"
        >
          <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-xs font-semibold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <NotificationPanel
          id={panelId}
          notifications={notifications}
          loading={loading}
          error={error}
          onClose={() => setOpen(false)}
          onMarkRead={handleMarkRead}
          onMarkAllRead={handleMarkAllRead}
          onViewIncident={handleViewIncident}
        />
      )}
    </div>
  );
}
