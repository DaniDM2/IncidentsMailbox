import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../components/Toast";
import { CreateIncidentPage } from "./CreateIncidentPage";

const createIncident = vi.fn();
const uploadIncidentAttachment = vi.fn();
const listAssignees = vi.fn();
const listUsers = vi.fn();
const reverseGeocode = vi.fn();
const searchAddresses = vi.fn();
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

vi.mock("../services/geocode", () => ({
  reverseGeocode: (...args: unknown[]) => reverseGeocode(...args),
  searchAddresses: (...args: unknown[]) => searchAddresses(...args),
}));

vi.mock("../components/IncidentMap", () => ({
  IncidentMap: ({
    onPick,
  }: {
    onPick?: (latitude: number, longitude: number) => void;
  }) => (
    <button
      type="button"
      onClick={() => onPick?.(42.687, -2.945)}
    >
      Simular clic en mapa
    </button>
  ),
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

const admin = {
  id: "admin-1",
  email: "admin@mailbox.local",
  name: "Admin",
  role: "ADMIN" as const,
};

describe("CreateIncidentPage", () => {
  beforeEach(() => {
    createIncident.mockReset();
    uploadIncidentAttachment.mockReset();
    reverseGeocode.mockReset();
    searchAddresses.mockReset();
    navigate.mockReset();
    createIncident.mockResolvedValue({ id: "i1" });
    uploadIncidentAttachment.mockResolvedValue({
      id: "a1",
      fileName: "photo.jpg",
      mimeType: "image/jpeg",
      url: "/api/incidents/i1/attachments/a1",
    });
    reverseGeocode.mockResolvedValue({
      label: "Calle Mayor 12, Miranda de Ebro",
      latitude: 42.687,
      longitude: -2.945,
    });
    searchAddresses.mockResolvedValue([]);
    listUsers.mockResolvedValue([]);
    listAssignees.mockResolvedValue([]);
  });

  it("hides latitude and longitude fields for citizens", () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <CreateIncidentPage user={citizen} />
        </ToastProvider>
      </MemoryRouter>,
    );

    expect(screen.queryByLabelText(/latitud/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/longitud/i)).not.toBeInTheDocument();
  });

  it("shows latitude and longitude fields for admins", async () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <CreateIncidentPage user={admin} />
        </ToastProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByLabelText(/latitud/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/longitud/i)).toBeInTheDocument();
  });

  it("submits a new incident", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <ToastProvider>
          <CreateIncidentPage user={citizen} />
        </ToastProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/título/i), "Farola rota");
    await user.type(screen.getByLabelText(/descripción/i), "No enciende");
    await user.type(screen.getByLabelText(/dirección/i), "Plaza 1");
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
    expect(
      screen.getByRole("status", { name: "Incidencia creada correctamente" }),
    ).toBeInTheDocument();
    expect(navigate).toHaveBeenCalledWith("/");
  });

  it("uploads selected photos when creating an incident", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <ToastProvider>
          <CreateIncidentPage user={citizen} />
        </ToastProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/título/i), "Farola rota");
    await user.type(screen.getByLabelText(/descripción/i), "No enciende");
    await user.type(screen.getByLabelText(/dirección/i), "Plaza 1");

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
        <ToastProvider>
          <CreateIncidentPage user={citizen} />
        </ToastProvider>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("link", { name: /volver al inicio/i }),
    ).toHaveAttribute("href", "/");
  });

  it("fills latitude and longitude when picking on the map without overwriting address", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <ToastProvider>
          <CreateIncidentPage user={citizen} />
        </ToastProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/título/i), "Farola rota");
    await user.type(screen.getByLabelText(/descripción/i), "No enciende");
    await user.type(screen.getByLabelText(/dirección/i), "Plaza 1");
    await user.click(screen.getByRole("button", { name: /simular clic en mapa/i }));
    await user.click(
      screen.getByRole("button", { name: "Crear incidencia" }),
    );

    expect(reverseGeocode).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(createIncident).toHaveBeenCalledWith({
        title: "Farola rota",
        description: "No enciende",
        address: "Plaza 1",
        latitude: 42.687,
        longitude: -2.945,
      });
    });
  });

  it("fills address from reverse geocode when map is picked and address is empty", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <ToastProvider>
          <CreateIncidentPage user={citizen} />
        </ToastProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/título/i), "Farola rota");
    await user.type(screen.getByLabelText(/descripción/i), "No enciende");
    await user.click(screen.getByRole("button", { name: /simular clic en mapa/i }));

    await waitFor(() => {
      expect(reverseGeocode).toHaveBeenCalledWith(
        42.687,
        -2.945,
        expect.any(AbortSignal),
      );
    });

    await waitFor(() => {
      expect(screen.getByRole("combobox")).toHaveValue(
        "Calle Mayor 12, Miranda de Ebro",
      );
    });

    expect(searchAddresses).not.toHaveBeenCalled();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Crear incidencia" }),
    );

    await waitFor(() => {
      expect(createIncident).toHaveBeenCalledWith({
        title: "Farola rota",
        description: "No enciende",
        address: "Calle Mayor 12, Miranda de Ebro",
        latitude: 42.687,
        longitude: -2.945,
      });
    });
  });

  it("clears the map pin and the address", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <ToastProvider>
          <CreateIncidentPage user={citizen} />
        </ToastProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/título/i), "Farola rota");
    await user.type(screen.getByLabelText(/descripción/i), "No enciende");
    await user.type(screen.getByLabelText(/dirección/i), "Plaza 1");
    await user.click(screen.getByRole("button", { name: /simular clic en mapa/i }));

    expect(
      await screen.findByRole("button", { name: /quitar ubicación/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /quitar ubicación/i }));

    expect(
      screen.queryByRole("button", { name: /quitar ubicación/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("combobox")).toHaveValue("");

    await user.type(screen.getByLabelText(/dirección/i), "Plaza 2");
    await user.click(
      screen.getByRole("button", { name: "Crear incidencia" }),
    );

    await waitFor(() => {
      expect(createIncident).toHaveBeenCalledWith({
        title: "Farola rota",
        description: "No enciende",
        address: "Plaza 2",
        latitude: null,
        longitude: null,
      });
    });
  });

  it("rejects coordinates outside Miranda bounds for admins", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <ToastProvider>
          <CreateIncidentPage user={admin} />
        </ToastProvider>
      </MemoryRouter>,
    );

    await user.type(await screen.findByLabelText(/título/i), "Farola rota");
    await user.type(screen.getByLabelText(/descripción/i), "No enciende");
    await user.type(screen.getByLabelText(/dirección/i), "Plaza 1");
    await user.type(screen.getByLabelText(/latitud/i), "40.4168");
    await user.type(screen.getByLabelText(/longitud/i), "-3.7038");
    await user.click(
      screen.getByRole("button", { name: "Crear incidencia" }),
    );

    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent(/miranda de ebro/i);
    expect(createIncident).not.toHaveBeenCalled();
  });
});
