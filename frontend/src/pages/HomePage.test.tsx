import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HomePage } from "./HomePage";
import type { AuthUser } from "../services/auth";

const listIncidents = vi.fn();
const listClusters = vi.fn();
const listCategories = vi.fn();

vi.mock("../services/incidents", () => ({
  listIncidents: (...args: unknown[]) => listIncidents(...args),
}));

vi.mock("../services/categories", () => ({
  listCategories: (...args: unknown[]) => listCategories(...args),
}));

vi.mock("../services/clusters", () => ({
  listClusters: (...args: unknown[]) => listClusters(...args),
  reclusterIncidents: vi.fn(),
  pollClusterJob: vi.fn(),
  removeClusterMember: vi.fn(),
}));

vi.mock("../components/IncidentMap", () => ({
  IncidentMap: ({
    markers,
    linkState,
  }: {
    markers: { id: string; title: string }[];
    linkState?: { from?: string };
  }) => (
    <div data-testid="incident-map" data-from={linkState?.from ?? ""}>
      {markers.map((marker) => (
        <span key={marker.id}>{marker.title}</span>
      ))}
    </div>
  ),
}));

function renderHome(user: AuthUser) {
  return render(
    <MemoryRouter>
      <HomePage user={user} />
    </MemoryRouter>,
  );
}

describe("HomePage", () => {
  beforeEach(() => {
    listIncidents.mockReset();
    listIncidents.mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      pageSize: 100,
    });
    listClusters.mockReset();
    listClusters.mockResolvedValue([]);
    listCategories.mockReset();
    listCategories.mockResolvedValue([
      { id: "cat-1", slug: "lighting", name: "Alumbrado público" },
    ]);
  });

  it("shows cluster summary without recluster for admin", async () => {
    listClusters.mockResolvedValue([
      {
        id: "c1",
        summary: "Farolas apagadas en el centro",
        memberCount: 1,
        memberIds: ["i1"],
        earliestCreatedAt: "2026-08-31T10:00:00.000Z",
        latestCreatedAt: "2026-08-31T10:00:00.000Z",
        members: [
          {
            id: "i1",
            title: "Farola rota",
            status: "OPEN",
            createdAt: "2026-08-31T10:00:00.000Z",
          },
        ],
        createdAt: "2026-08-31T12:00:00.000Z",
        updatedAt: "2026-08-31T12:00:00.000Z",
      },
    ]);

    renderHome({
      id: "1",
      email: "admin@admin.com",
      name: "Admin",
      role: "ADMIN",
    });

    expect(
      await screen.findByRole("heading", { name: /resumen de grupos/i }),
    ).toBeInTheDocument();
    expect(listClusters).toHaveBeenCalled();
    expect(
      screen.getByText(/farolas apagadas en el centro/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /reagrupar con ia/i }),
    ).not.toBeInTheDocument();
  });

  it("hides cluster summary for citizen", () => {
    renderHome({
      id: "2",
      email: "ciudadano@ciudadano.com",
      name: "Ciudadano",
      role: "CITIZEN",
    });

    expect(
      screen.queryByRole("heading", { name: /resumen de grupos/i }),
    ).not.toBeInTheDocument();
    expect(listClusters).not.toHaveBeenCalled();
  });

  it("hides cluster summary for technician", () => {
    renderHome({
      id: "tech-1",
      email: "tecnico@tecnico.com",
      name: "Técnico",
      role: "TECHNICIAN",
    });

    expect(
      screen.queryByRole("heading", { name: /resumen de grupos/i }),
    ).not.toBeInTheDocument();
    expect(listClusters).not.toHaveBeenCalled();
  });

  it("shows open incidents for citizen", async () => {
    listIncidents.mockResolvedValue({
      items: [
      {
        id: "i1",
        title: "Farola rota",
        description: "No enciende",
        address: "Calle Mayor 1",
        latitude: null,
        longitude: null,
        status: "OPEN",
        categoryId: null,
        categoryName: null,
        reporterId: "2",
        assigneeId: null,
        attachments: [],
        createdAt: "2026-08-31T10:00:00.000Z",
        updatedAt: "2026-08-31T10:00:00.000Z",
      },
      {
        id: "i2",
        title: "Incidencia cerrada",
        description: "Ya resuelta",
        address: "Calle Menor 2",
        latitude: null,
        longitude: null,
        status: "CLOSED",
        categoryId: null,
        categoryName: null,
        reporterId: "2",
        assigneeId: null,
        attachments: [],
        createdAt: "2026-08-30T10:00:00.000Z",
        updatedAt: "2026-08-31T11:00:00.000Z",
      },
      ],
      total: 2,
      page: 1,
      pageSize: 100,
    });

    renderHome({
      id: "2",
      email: "ciudadano@ciudadano.com",
      name: "Ciudadano",
      role: "CITIZEN",
    });

    expect(
      await screen.findByRole("heading", { name: /incidencias abiertas/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /farola rota/i }),
    ).toHaveAttribute("href", "/incidents/i1");
    expect(
      screen.queryByRole("link", { name: /incidencia cerrada/i }),
    ).not.toBeInTheDocument();
  });

  it("shows assigned active incidents for technician", async () => {
    listIncidents.mockResolvedValue({
      items: [
      {
        id: "i1",
        title: "Farola rota",
        description: "No enciende",
        address: "Calle Mayor 1",
        latitude: null,
        longitude: null,
        status: "IN_PROGRESS",
        categoryId: null,
        categoryName: null,
        reporterId: "2",
        assigneeId: "tech-1",
        attachments: [],
        createdAt: "2026-08-31T10:00:00.000Z",
        updatedAt: "2026-08-31T10:00:00.000Z",
      },
      {
        id: "i2",
        title: "Otra incidencia",
        description: "Sin asignar",
        address: "Calle Menor 2",
        latitude: null,
        longitude: null,
        status: "OPEN",
        categoryId: null,
        categoryName: null,
        reporterId: "2",
        assigneeId: null,
        attachments: [],
        createdAt: "2026-08-30T10:00:00.000Z",
        updatedAt: "2026-08-31T11:00:00.000Z",
      },
      {
        id: "i3",
        title: "Incidencia resuelta",
        description: "Hecha",
        address: "Calle Vieja 3",
        latitude: null,
        longitude: null,
        status: "RESOLVED",
        categoryId: null,
        categoryName: null,
        reporterId: "2",
        assigneeId: "tech-1",
        attachments: [],
        createdAt: "2026-08-29T10:00:00.000Z",
        updatedAt: "2026-08-31T12:00:00.000Z",
      },
      ],
      total: 3,
      page: 1,
      pageSize: 100,
    });

    renderHome({
      id: "tech-1",
      email: "tecnico@tecnico.com",
      name: "Técnico",
      role: "TECHNICIAN",
    });

    expect(
      await screen.findByRole("heading", { name: /incidencias asignadas/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /farola rota/i }),
    ).toHaveAttribute("href", "/incidents/i1");
    expect(
      screen.queryByRole("link", { name: /otra incidencia/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /incidencia resuelta/i }),
    ).not.toBeInTheDocument();
  });

  it("shows map markers for citizen open incidents with coordinates", async () => {
    listIncidents.mockResolvedValue({
      items: [
        {
          id: "i1",
          title: "Farola rota",
          description: "No enciende",
          address: "Calle Mayor 1",
          latitude: 42.687,
          longitude: -2.945,
          status: "OPEN",
          priority: "HIGH",
          categoryId: "cat-1",
          categoryName: "Alumbrado público",
          reporterId: "2",
          assigneeId: null,
          attachments: [],
          createdAt: "2026-08-31T10:00:00.000Z",
          updatedAt: "2026-08-31T10:00:00.000Z",
        },
        {
          id: "i2",
          title: "Sin ubicación",
          description: "Sin coords",
          address: "Calle Menor 2",
          latitude: null,
          longitude: null,
          status: "OPEN",
          priority: "LOW",
          categoryId: null,
          categoryName: null,
          reporterId: "2",
          assigneeId: null,
          attachments: [],
          createdAt: "2026-08-30T10:00:00.000Z",
          updatedAt: "2026-08-30T10:00:00.000Z",
        },
      ],
      total: 2,
      page: 1,
      pageSize: 100,
    });

    renderHome({
      id: "2",
      email: "ciudadano@ciudadano.com",
      name: "Ciudadano",
      role: "CITIZEN",
    });

    expect(
      await screen.findByRole("heading", { name: /mapa de incidencias/i }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("incident-map")).toHaveTextContent("Farola rota");
    expect(screen.getByTestId("incident-map")).not.toHaveTextContent(
      "Sin ubicación",
    );
    expect(screen.getByTestId("incident-map")).toHaveAttribute(
      "data-from",
      "home",
    );
  });

  it("shows admin map filters and filters markers by status", async () => {
    const user = userEvent.setup();
    listIncidents.mockResolvedValue({
      items: [
        {
          id: "i1",
          title: "Abierta con mapa",
          description: "d",
          address: "a",
          latitude: 42.687,
          longitude: -2.945,
          status: "OPEN",
          priority: "HIGH",
          categoryId: "cat-1",
          categoryName: "Alumbrado público",
          reporterId: "2",
          assigneeId: null,
          attachments: [],
          createdAt: "2026-08-31T10:00:00.000Z",
          updatedAt: "2026-08-31T10:00:00.000Z",
        },
        {
          id: "i2",
          title: "En progreso con mapa",
          description: "d",
          address: "a",
          latitude: 42.688,
          longitude: -2.946,
          status: "IN_PROGRESS",
          priority: "MEDIUM",
          categoryId: null,
          categoryName: null,
          reporterId: "2",
          assigneeId: "tech-1",
          attachments: [],
          createdAt: "2026-08-30T10:00:00.000Z",
          updatedAt: "2026-08-30T10:00:00.000Z",
        },
      ],
      total: 2,
      page: 1,
      pageSize: 100,
    });

    renderHome({
      id: "1",
      email: "admin@admin.com",
      name: "Admin",
      role: "ADMIN",
    });

    expect(
      await screen.findByRole("heading", { name: /mapa de incidencias/i }),
    ).toBeInTheDocument();
    expect(listIncidents).toHaveBeenCalled();
    expect(listCategories).toHaveBeenCalled();
    expect(screen.getByLabelText(/filtrar por estado/i)).toBeInTheDocument();
    expect(screen.getByTestId("incident-map")).toHaveTextContent(
      "Abierta con mapa",
    );
    expect(screen.getByTestId("incident-map")).toHaveTextContent(
      "En progreso con mapa",
    );

    await user.selectOptions(
      screen.getByLabelText(/filtrar por estado/i),
      "OPEN",
    );

    expect(screen.getByTestId("incident-map")).toHaveTextContent(
      "Abierta con mapa",
    );
    expect(screen.getByTestId("incident-map")).not.toHaveTextContent(
      "En progreso con mapa",
    );
  });
});
