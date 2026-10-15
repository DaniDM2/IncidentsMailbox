import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { notifyNotificationsChanged } from "../services/notificationsEvents";
import { NotificationBell } from "./NotificationBell";

const listNotifications = vi.fn();

vi.mock("../services/notifications", () => ({
  listNotifications: (...args: unknown[]) => listNotifications(...args),
}));

describe("NotificationBell", () => {
  beforeEach(() => {
    listNotifications.mockReset();
  });

  it("shows unread count badge", async () => {
    listNotifications.mockResolvedValue([
      {
        id: "n1",
        type: "INCIDENT_ASSIGNED",
        incidentId: "i1",
        message: "Uno",
        readAt: null,
        createdAt: "2026-08-31T10:00:00.000Z",
      },
      {
        id: "n2",
        type: "INCIDENT_ASSIGNED",
        incidentId: "i2",
        message: "Dos",
        readAt: "2026-08-31T11:00:00.000Z",
        createdAt: "2026-08-31T10:30:00.000Z",
      },
    ]);

    render(
      <MemoryRouter>
        <NotificationBell />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("link", { name: "1 notificaciones sin leer" }),
    ).toHaveAttribute("href", "/notifications");
  });

  it("refreshes unread count when notifications change", async () => {
    listNotifications
      .mockResolvedValueOnce([
        {
          id: "n1",
          type: "INCIDENT_ASSIGNED",
          incidentId: "i1",
          message: "Uno",
          readAt: null,
          createdAt: "2026-08-31T10:00:00.000Z",
        },
      ])
      .mockResolvedValueOnce([]);

    render(
      <MemoryRouter>
        <NotificationBell />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("link", { name: "1 notificaciones sin leer" }),
    ).toBeInTheDocument();

    notifyNotificationsChanged();

    await waitFor(() => {
      expect(
        screen.getByRole("link", { name: "Notificaciones" }),
      ).toBeInTheDocument();
    });
    expect(listNotifications).toHaveBeenCalledTimes(2);
  });
});
