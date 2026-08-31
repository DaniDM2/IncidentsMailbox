import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { HomePage } from "./HomePage";
import type { AuthUser } from "../services/auth";

vi.mock("../services/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../services/auth")>();
  return {
    ...actual,
    logout: vi.fn(),
  };
});

vi.mock("../services/notifications", () => ({
  listNotifications: vi.fn().mockResolvedValue([]),
}));

function renderHome(user: AuthUser) {
  return render(
    <MemoryRouter>
      <HomePage user={user} onLoggedOut={() => undefined} />
    </MemoryRouter>,
  );
}

describe("HomePage", () => {
  it("shows manage users link for admin", () => {
    renderHome({
      id: "1",
      email: "admin@mailbox.local",
      name: "Admin",
      role: "ADMIN",
    });

    expect(
      screen.getByRole("link", { name: /gestionar usuarios/i }),
    ).toHaveAttribute("href", "/admin/users");
  });

  it("shows incident links for citizen", () => {
    renderHome({
      id: "2",
      email: "ciudadano@mailbox.local",
      name: "Ciudadano",
      role: "CITIZEN",
    });

    expect(
      screen.queryByRole("link", { name: /gestionar usuarios/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /mis incidencias/i }),
    ).toHaveAttribute("href", "/incidents");
    expect(
      screen.getByRole("link", { name: /reportar incidencia/i }),
    ).toHaveAttribute("href", "/incidents/new");
  });
});
