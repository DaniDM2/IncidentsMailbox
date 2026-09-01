import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CreateIncidentPage } from "./CreateIncidentPage";

const createIncident = vi.fn();
const uploadIncidentAttachment = vi.fn();
const listAssignees = vi.fn();
const listUsers = vi.fn();
const navigate = vi.fn();

vi.mock("../services/incidents", () => ({
  createIncident: (...args: unknown[]) => createIncident(...args),
  uploadIncidentAttachment: (...args: unknown[]) =>
    uploadIncidentAttachment(...args),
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
    uploadIncidentAttachment.mockReset();
    navigate.mockReset();
    createIncident.mockResolvedValue({ id: "i1" });
    uploadIncidentAttachment.mockResolvedValue({
      id: "a1",
      fileName: "photo.jpg",
      mimeType: "image/jpeg",
      url: "/api/incidents/i1/attachments/a1",
    });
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
    expect(navigate).toHaveBeenCalledWith("/");
  });

  it("uploads selected photos when creating an incident", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <CreateIncidentPage user={citizen} />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText("Título"), "Farola rota");
    await user.type(screen.getByLabelText("Descripción"), "No enciende");
    await user.type(screen.getByLabelText("Dirección"), "Plaza 1");

    const file = new File(["fake"], "photo.jpg", { type: "image/jpeg" });
    await user.upload(screen.getByLabelText("Fotos (opcional)"), file);
    await user.click(
      screen.getByRole("button", { name: "Crear incidencia" }),
    );

    await waitFor(() => {
      expect(createIncident).toHaveBeenCalled();
    });
    expect(uploadIncidentAttachment).toHaveBeenCalledWith("i1", file);
    expect(navigate).toHaveBeenCalledWith("/");
  });

  it("links back to home for citizens", () => {
    render(
      <MemoryRouter>
        <CreateIncidentPage user={citizen} />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("link", { name: /volver al inicio/i }),
    ).toHaveAttribute("href", "/");
  });
});
