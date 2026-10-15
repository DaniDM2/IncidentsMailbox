import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../components/Toast";
import { AdminUsersPage } from "./AdminUsersPage";
import { demoUsers } from "../test/users";

const listUsers = vi.fn();
const createUser = vi.fn();
const updateUser = vi.fn();
const deleteUser = vi.fn();

vi.mock("../services/users", () => ({
  listUsers: (...args: unknown[]) => listUsers(...args),
  createUser: (...args: unknown[]) => createUser(...args),
  updateUser: (...args: unknown[]) => updateUser(...args),
  deleteUser: (...args: unknown[]) => deleteUser(...args),
}));

describe("AdminUsersPage", () => {
  beforeEach(() => {
    listUsers.mockReset();
    createUser.mockReset();
    updateUser.mockReset();
    deleteUser.mockReset();
    listUsers.mockResolvedValue([
      {
        id: demoUsers.citizen.id,
        email: demoUsers.citizen.email,
        name: demoUsers.citizen.name,
        role: "CITIZEN",
      },
    ]);
  });

  it("redirects tech lead away from user management", () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <AdminUsersPage user={demoUsers.techLead} />
        </ToastProvider>
      </MemoryRouter>,
    );

    expect(listUsers).not.toHaveBeenCalled();
  });

  it("lists users and creates a new one", async () => {
    const user = userEvent.setup();
    createUser.mockResolvedValue({
      id: "new-1",
      email: "nuevo@nuevo.com",
      name: "Nuevo",
      role: "TECHNICIAN",
    });

    render(
      <MemoryRouter>
        <ToastProvider>
          <AdminUsersPage user={demoUsers.admin} />
        </ToastProvider>
      </MemoryRouter>,
    );

    expect(
      await screen.findByText((content) =>
        content.includes(demoUsers.citizen.email),
      ),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/nombre/i), "Nuevo");
    await user.type(screen.getByLabelText(/email/i), "nuevo@nuevo.com");
    await user.type(screen.getByLabelText(/^contraseña/i), "nuevo123");
    await user.selectOptions(screen.getByLabelText(/^rol/i), "TECHNICIAN");
    await user.click(screen.getByRole("button", { name: /crear usuario/i }));

    await waitFor(() => {
      expect(createUser).toHaveBeenCalledWith({
        email: "nuevo@nuevo.com",
        name: "Nuevo",
        password: "nuevo123",
        role: "TECHNICIAN",
      });
    });

    expect(
      await screen.findByRole("status", {
        name: "Usuario creado correctamente",
      }),
    ).toBeInTheDocument();

    expect(
      await screen.findByText((content) =>
        content.includes("nuevo@nuevo.com"),
      ),
    ).toBeInTheDocument();
  });

  it("can create a tech lead user", async () => {
    const user = userEvent.setup();
    createUser.mockResolvedValue({
      id: "new-lead",
      email: "otro@jefe.com",
      name: "Otro Jefe",
      role: "TECH_LEAD",
    });

    render(
      <MemoryRouter>
        <ToastProvider>
          <AdminUsersPage user={demoUsers.admin} />
        </ToastProvider>
      </MemoryRouter>,
    );

    await screen.findByText((content) =>
      content.includes(demoUsers.citizen.email),
    );

    await user.type(screen.getByLabelText(/nombre/i), "Otro Jefe");
    await user.type(screen.getByLabelText(/email/i), "otro@jefe.com");
    await user.type(screen.getByLabelText(/^contraseña/i), "jefe123");
    await user.selectOptions(screen.getByLabelText(/^rol/i), "TECH_LEAD");
    await user.click(screen.getByRole("button", { name: /crear usuario/i }));

    await waitFor(() => {
      expect(createUser).toHaveBeenCalledWith({
        email: "otro@jefe.com",
        name: "Otro Jefe",
        password: "jefe123",
        role: "TECH_LEAD",
      });
    });
  });
});
