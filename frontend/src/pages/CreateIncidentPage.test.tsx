import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CreateIncidentPage } from "./CreateIncidentPage";

const createIncident = vi.fn();
const listAssignees = vi.fn();
const listUsers = vi.fn();
const navigate = vi.fn();

vi.mock("../services/incidents", () => ({
  createIncident: (...args: unknown[]) => createIncident(...args),
  listAssignees: (...args: unknown[]) => listAssignees(...args),
}));

vi.mock("../services/users", () => ({
  listUsers: (...args: unknown[]) => listUsers(...args),
}));

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => navigate,
  };
});

const citizen = {
  id: "citizen-1",
  email: "ciudadano@mailbox.local",
  name: "Ciudadano",
  role: "CITIZEN" as const,
};

describe("CreateIncidentPage", () => {
  beforeEach(() => {
    createIncident.mockReset();
    navigate.mockReset();
    createIncident.mockResolvedValue({ id: "i1" });
  });

  it("submits a new incident", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <CreateIncidentPage user={citizen} />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText("Título"), "Farola rota");
    await user.type(screen.getByLabelText("Descripción"), "No enciende");
    await user.type(screen.getByLabelText("Dirección"), "Plaza 1");
    await user.click(
      screen.getByRole("button", { name: "Crear incidencia" }),
    );

    await waitFor(() => {
      expect(createIncident).toHaveBeenCalledWith({
        title: "Farola rota",
        description: "No enciende",
        address: "Plaza 1",
        latitude: null,
        longitude: null,
      });
    });
    expect(navigate).toHaveBeenCalledWith("/incidents/i1");
  });
});
