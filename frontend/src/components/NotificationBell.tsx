import { Link } from "react-router-dom";
import { useCallback, useEffect, useState } from "react";
import { listNotifications } from "../services/notifications";
import { NOTIFICATIONS_CHANGED_EVENT } from "../services/notificationsEvents";

const REFRESH_MS = 30_000;

export function NotificationBell() {
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshUnreadCount = useCallback(() => {
    void listNotifications()
      .then((items) => {
        setUnreadCount(items.filter((item) => !item.readAt).length);
      })
      .catch(() => {
        setUnreadCount(0);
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

  const label =
    unreadCount > 0
      ? `${unreadCount} notificaciones sin leer`
      : "Notificaciones";

  return (
    <Link
      to="/notifications"
      aria-label={label}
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
    </Link>
  );
}
