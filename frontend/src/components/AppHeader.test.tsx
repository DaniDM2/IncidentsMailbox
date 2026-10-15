import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppHeader } from "./AppHeader";
import { demoUsers } from "../test/users";

const logout = vi.fn();
const listNotifications = vi.fn();
const onLoggedOut = vi.fn();

vi.mock("../services/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../services/auth")>();
  return {
    ...actual,
    logout: (...args: unknown[]) => logout(...args),
  };
});

vi.mock("../services/notifications", () => ({
  listNotifications: (...args: unknown[]) => listNotifications(...args),
}));

describe("AppHeader", () => {
  beforeEach(() => {
    logout.mockReset();
    logout.mockResolvedValue(undefined);
    onLoggedOut.mockReset();
    listNotifications.mockReset();
    listNotifications.mockResolvedValue([]);
  });

  it("shows manage users link for admin", () => {
    render(
      <MemoryRouter>
        <AppHeader user={demoUsers.admin} onLoggedOut={onLoggedOut} />
      </MemoryRouter>,
    );

    const nav = screen.getByRole("navigation", { name: /funcionalidades/i });
    expect(
      within(nav).getByRole("link", { name: /gestionar usuarios/i }),
    ).toHaveAttribute("href", "/admin/users");
    expect(
      within(nav).getByRole("link", { name: /incidencias/i }),
    ).toHaveAttribute("href", "/incidents");
    expect(
      screen.getByRole("link", { name: /buzon incidencias mde/i }),
    ).toHaveAttribute("href", "/");
  });

  it("shows incidents but hides manage users for tech lead", () => {
    render(
      <MemoryRouter>
        <AppHeader user={demoUsers.techLead} onLoggedOut={onLoggedOut} />
      </MemoryRouter>,
    );

    const nav = screen.getByRole("navigation", { name: /funcionalidades/i });
    expect(
      within(nav).getByRole("link", { name: /incidencias/i }),
    ).toHaveAttribute("href", "/incidents");
    expect(
      screen.queryByRole("link", { name: /gestionar usuarios/i }),
    ).not.toBeInTheDocument();
  });

  it("shows report link for citizen and hides staff links", () => {
    render(
      <MemoryRouter>
        <AppHeader user={demoUsers.citizen} onLoggedOut={onLoggedOut} />
      </MemoryRouter>,
    );

    const reportLink = screen.getByRole("link", {
      name: /reportar incidencia/i,
    });
    expect(reportLink).toHaveAttribute("href", "/incidents/new");
    expect(reportLink).toHaveAttribute(
      "title",
      "Crea un nuevo reporte ciudadano.",
    );
    expect(
      screen.queryByRole("link", { name: /gestionar usuarios/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /^incidencias$/i }),
    ).not.toBeInTheDocument();
  });

  it("logs out when clicking the logout button", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <AppHeader user={demoUsers.admin} onLoggedOut={onLoggedOut} />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: /cerrar sesión/i }));

    expect(logout).toHaveBeenCalled();
    expect(onLoggedOut).toHaveBeenCalled();
  });

  it("shows notification bell for technician with unread count", async () => {
    listNotifications.mockResolvedValue([
      {
        id: "n1",
        type: "INCIDENT_ASSIGNED",
        incidentId: "i1",
        message: "Te han asignado la incidencia «Issue»",
        readAt: null,
        createdAt: "2026-08-31T10:00:00.000Z",
      },
    ]);

    render(
      <MemoryRouter>
        <AppHeader user={demoUsers.technician} onLoggedOut={onLoggedOut} />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("button", { name: "1 notificaciones sin leer" }),
    ).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
  });

  it("shows notification bell for citizen", async () => {
    render(
      <MemoryRouter>
        <AppHeader user={demoUsers.citizen} onLoggedOut={onLoggedOut} />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("button", { name: /notificaciones/i }),
    ).toBeInTheDocument();
  });
});
