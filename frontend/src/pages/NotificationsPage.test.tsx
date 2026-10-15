import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationsPage } from "./NotificationsPage";

const listNotifications = vi.fn();
const markNotificationRead = vi.fn();
const notifyNotificationsChangedMock = vi.fn();

vi.mock("../services/notifications", () => ({
  listNotifications: (...args: unknown[]) => listNotifications(...args),
  markNotificationRead: (...args: unknown[]) => markNotificationRead(...args),
  markAllNotificationsRead: vi.fn(),
}));

vi.mock("../services/notificationsEvents", () => ({
  notifyNotificationsChanged: (...args: unknown[]) =>
    notifyNotificationsChangedMock(...args),
}));

describe("NotificationsPage", () => {
  beforeEach(() => {
    listNotifications.mockReset();
    markNotificationRead.mockReset();
    notifyNotificationsChangedMock.mockReset();
    listNotifications.mockResolvedValue([
      {
        id: "n1",
        type: "INCIDENT_ASSIGNED",
        incidentId: "i1",
        message: "Te han asignado la incidencia «Farola rota»",
        readAt: null,
        createdAt: "2026-08-31T10:00:00.000Z",
      },
    ]);
    markNotificationRead.mockResolvedValue({
      id: "n1",
      type: "INCIDENT_ASSIGNED",
      incidentId: "i1",
      message: "Te han asignado la incidencia «Farola rota»",
      readAt: "2026-08-31T10:01:00.000Z",
      createdAt: "2026-08-31T10:00:00.000Z",
    });
  });

  it("lists notifications and marks one as read", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <NotificationsPage />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText("Te han asignado la incidencia «Farola rota»"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Marcar leída" }));

    await waitFor(() => {
      expect(markNotificationRead).toHaveBeenCalledWith("n1");
    });
    expect(notifyNotificationsChangedMock).toHaveBeenCalled();
  });
});
