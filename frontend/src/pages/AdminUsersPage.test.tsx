import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../components/Toast";
import { AdminUsersPage } from "./AdminUsersPage";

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

const admin = {
  id: "admin-1",
  email: "admin@mailbox.local",
  name: "Admin",
  role: "ADMIN" as const,
};

describe("AdminUsersPage", () => {
  beforeEach(() => {
    listUsers.mockReset();
    createUser.mockReset();
    updateUser.mockReset();
    deleteUser.mockReset();
    listUsers.mockResolvedValue([
      {
        id: "citizen-1",
        email: "ciudadano@mailbox.local",
        name: "Ciudadano",
        role: "CITIZEN",
      },
    ]);
  });

  it("lists users and creates a new one", async () => {
    const user = userEvent.setup();
    createUser.mockResolvedValue({
      id: "new-1",
      email: "nuevo@mailbox.local",
      name: "Nuevo",
      role: "TECHNICIAN",
    });

    render(
      <MemoryRouter>
        <ToastProvider>
          <AdminUsersPage user={admin} />
        </ToastProvider>
      </MemoryRouter>,
    );

    expect(
      await screen.findByText((content) =>
        content.includes("ciudadano@mailbox.local"),
      ),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/nombre/i), "Nuevo");
    await user.type(screen.getByLabelText(/email/i), "nuevo@mailbox.local");
    await user.type(screen.getByLabelText(/^contraseña/i), "nuevo123");
    await user.selectOptions(screen.getByLabelText(/^rol/i), "TECHNICIAN");
    await user.click(screen.getByRole("button", { name: /crear usuario/i }));

    await waitFor(() => {
      expect(createUser).toHaveBeenCalledWith({
        email: "nuevo@mailbox.local",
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
        content.includes("nuevo@mailbox.local"),
      ),
    ).toBeInTheDocument();
  });
});
