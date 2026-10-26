import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { notifyNotificationsChanged } from "../services/notificationsEvents";
import { NotificationBell } from "./NotificationBell";

const listNotifications = vi.fn();
const markNotificationRead = vi.fn();
const markAllNotificationsRead = vi.fn();
const notifyNotificationsChangedMock = vi.fn();

vi.mock("../services/notifications", () => ({
  listNotifications: (...args: unknown[]) => listNotifications(...args),
  markNotificationRead: (...args: unknown[]) => markNotificationRead(...args),
  markAllNotificationsRead: (...args: unknown[]) =>
    markAllNotificationsRead(...args),
}));

vi.mock("../services/notificationsEvents", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../services/notificationsEvents")>();
  return {
    ...actual,
    notifyNotificationsChanged: () => {
      notifyNotificationsChangedMock();
      actual.notifyNotificationsChanged();
    },
  };
});

const sampleNotification = {
  id: "n1",
  type: "INCIDENT_ASSIGNED" as const,
  incidentId: "i1",
  message: "Te han asignado la incidencia «Farola rota»",
  readAt: null as string | null,
  createdAt: "2026-08-31T10:00:00.000Z",
};

describe("NotificationBell", () => {
  beforeEach(() => {
    listNotifications.mockReset();
    markNotificationRead.mockReset();
    markAllNotificationsRead.mockReset();
    notifyNotificationsChangedMock.mockReset();
    listNotifications.mockResolvedValue([sampleNotification]);
    markNotificationRead.mockResolvedValue({
      ...sampleNotification,
      readAt: "2026-08-31T10:01:00.000Z",
    });
    markAllNotificationsRead.mockResolvedValue(undefined);
  });

  it("shows unread count badge on the bell button", async () => {
    listNotifications.mockResolvedValue([
      sampleNotification,
      {
        ...sampleNotification,
        id: "n2",
        incidentId: "i2",
        message: "Dos",
        readAt: "2026-08-31T11:00:00.000Z",
      },
    ]);

    render(
      <MemoryRouter>
        <NotificationBell />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("button", { name: "1 notificaciones sin leer" }),
    ).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
  });

  it("refreshes unread count when notifications change", async () => {
    listNotifications
      .mockResolvedValueOnce([sampleNotification])
      .mockResolvedValueOnce([]);

    render(
      <MemoryRouter>
        <NotificationBell />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("button", { name: "1 notificaciones sin leer" }),
    ).toBeInTheDocument();

    notifyNotificationsChanged();

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Notificaciones" }),
      ).toBeInTheDocument();
    });
  });

  it("opens panel listing notifications", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <NotificationBell />
      </MemoryRouter>,
    );

    await user.click(
      await screen.findByRole("button", { name: "1 notificaciones sin leer" }),
    );

    expect(
      await screen.findByText("Te han asignado la incidencia «Farola rota»"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Notificaciones" }),
    ).toBeInTheDocument();
  });

  it("keeps the panel within the viewport on small screens", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <NotificationBell />
      </MemoryRouter>,
    );

    await user.click(
      await screen.findByRole("button", { name: "1 notificaciones sin leer" }),
    );

    const panel = await screen.findByRole("dialog", {
      name: "Notificaciones",
    });
    expect(panel.className).toMatch(/\bfixed\b/);
    expect(panel.className).toMatch(/\binset-x-3\b/);
    expect(panel.className).toMatch(/\bsm:absolute\b/);
  });

  it("hides mark all read when there are 2 or fewer unread", async () => {
    const user = userEvent.setup();
    listNotifications.mockResolvedValue([
      sampleNotification,
      { ...sampleNotification, id: "n2", incidentId: "i2" },
    ]);

    render(
      <MemoryRouter>
        <NotificationBell />
      </MemoryRouter>,
    );

    await user.click(
      await screen.findByRole("button", { name: "2 notificaciones sin leer" }),
    );

    expect(await screen.findByText("2 sin leer")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Marcar todas como leídas" }),
    ).not.toBeInTheDocument();
  });

  it("shows mark all read when there are more than 2 unread", async () => {
    const user = userEvent.setup();
    listNotifications.mockResolvedValue([
      sampleNotification,
      { ...sampleNotification, id: "n2", incidentId: "i2" },
      { ...sampleNotification, id: "n3", incidentId: "i3" },
    ]);

    render(
      <MemoryRouter>
        <NotificationBell />
      </MemoryRouter>,
    );

    await user.click(
      await screen.findByRole("button", { name: "3 notificaciones sin leer" }),
    );

    expect(
      await screen.findByRole("button", { name: "Marcar todas como leídas" }),
    ).toBeInTheDocument();
  });

  it("closes panel with close button", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <NotificationBell />
      </MemoryRouter>,
    );

    await user.click(
      await screen.findByRole("button", { name: "1 notificaciones sin leer" }),
    );
    expect(
      await screen.findByText("Te han asignado la incidencia «Farola rota»"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cerrar" }));

    expect(
      screen.queryByText("Te han asignado la incidencia «Farola rota»"),
    ).not.toBeInTheDocument();
  });

  it("closes panel when clicking outside", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <div>
          <button type="button">Fuera</button>
          <NotificationBell />
        </div>
      </MemoryRouter>,
    );

    await user.click(
      await screen.findByRole("button", { name: "1 notificaciones sin leer" }),
    );
    expect(
      await screen.findByText("Te han asignado la incidencia «Farola rota»"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Fuera" }));

    expect(
      screen.queryByText("Te han asignado la incidencia «Farola rota»"),
    ).not.toBeInTheDocument();
  });

  it("marks one notification as read", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <NotificationBell />
      </MemoryRouter>,
    );

    await user.click(
      await screen.findByRole("button", { name: "1 notificaciones sin leer" }),
    );
    await user.click(
      await screen.findByRole("button", { name: "Marcar leída" }),
    );

    await waitFor(() => {
      expect(markNotificationRead).toHaveBeenCalledWith("n1");
    });
    expect(notifyNotificationsChangedMock).toHaveBeenCalled();
  });

  it("navigates to incident and closes panel", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<NotificationBell />} />
          <Route
            path="/incidents/:id"
            element={<p>Detalle incidencia</p>}
          />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(
      await screen.findByRole("button", { name: "1 notificaciones sin leer" }),
    );
    await user.click(
      await screen.findByRole("link", { name: "Ver incidencia" }),
    );

    expect(await screen.findByText("Detalle incidencia")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Notificaciones" }),
    ).not.toBeInTheDocument();
  });

  it("navigates to home clusters for RECLUSTER_SUGGESTED", async () => {
    const user = userEvent.setup();
    listNotifications.mockResolvedValue([
      {
        ...sampleNotification,
        type: "RECLUSTER_SUGGESTED",
        message: "Hay 10 incidencias sin agrupar. Considera lanzar el agrupado de clusters.",
      },
    ]);

    render(
      <MemoryRouter initialEntries={["/incidents"]}>
        <Routes>
          <Route path="/incidents" element={<NotificationBell />} />
          <Route path="/" element={<p>Página principal</p>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(
      await screen.findByRole("button", { name: "1 notificaciones sin leer" }),
    );
    const link = await screen.findByRole("link", { name: "Reagrupar con IA" });
    expect(link).toHaveAttribute("href", "/#clusters");
    await user.click(link);

    expect(await screen.findByText("Página principal")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Notificaciones" }),
    ).not.toBeInTheDocument();
  });
});
