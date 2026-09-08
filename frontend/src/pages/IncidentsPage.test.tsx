import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { IncidentsPage } from "./IncidentsPage";
import type { PaginatedIncidents } from "../services/incidents";

const listIncidents = vi.fn();
const listAssignees = vi.fn();
const listClusters = vi.fn();
const listCategories = vi.fn();

vi.mock("../services/incidents", () => ({
  listIncidents: (...args: unknown[]) => listIncidents(...args),
  listAssignees: (...args: unknown[]) => listAssignees(...args),
  classifyIncidents: vi.fn(),
}));

vi.mock("../services/categories", () => ({
  listCategories: (...args: unknown[]) => listCategories(...args),
}));

vi.mock("../services/clusters", () => ({
  listClusters: (...args: unknown[]) => listClusters(...args),
  reclusterIncidents: vi.fn(),
  pollClusterJob: vi.fn(),
  addClusterMember: vi.fn(),
  removeClusterMember: vi.fn(),
  getClusterJob: vi.fn(),
}));

const citizen = {
  id: "citizen-1",
  email: "ciudadano@mailbox.local",
  name: "Ciudadano",
  role: "CITIZEN" as const,
};

const technician = {
  id: "tech-1",
  email: "tecnico@mailbox.local",
  name: "Técnico",
  role: "TECHNICIAN" as const,
};

const admin = {
  id: "admin-1",
  email: "admin@mailbox.local",
  name: "Admin",
  role: "ADMIN" as const,
};

function emptyPaginated(): PaginatedIncidents {
  return { items: [], total: 0, page: 1, pageSize: 10 };
}

function paginatedWithItems(
  items: PaginatedIncidents["items"],
  overrides: Partial<PaginatedIncidents> = {},
): PaginatedIncidents {
  return {
    items,
    total: overrides.total ?? items.length,
    page: overrides.page ?? 1,
    pageSize: overrides.pageSize ?? 10,
    ...overrides,
  };
}

describe("IncidentsPage", () => {
  beforeEach(() => {
    listIncidents.mockReset();
    listAssignees.mockReset();
    listClusters.mockReset();
    listCategories.mockReset();
    listIncidents.mockResolvedValue(emptyPaginated());
    listAssignees.mockResolvedValue([
      {
        id: "tech-1",
        email: "tecnico@mailbox.local",
        name: "Técnico",
        role: "TECHNICIAN",
      },
    ]);
    listClusters.mockResolvedValue([]);
    listCategories.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows create button for citizens", async () => {
    render(
      <MemoryRouter>
        <IncidentsPage user={citizen} />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("link", { name: "Nueva incidencia" }),
    ).toBeInTheDocument();
  });

  it("hides create button for technicians", async () => {
    render(
      <MemoryRouter>
        <IncidentsPage user={technician} />
      </MemoryRouter>,
    );

    expect(await screen.findByText("No hay incidencias.")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Nueva incidencia" }),
    ).not.toBeInTheDocument();
  });

  it("shows cluster summary section only for admin", async () => {
    render(
      <MemoryRouter>
        <IncidentsPage user={admin} />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: "Resumen de grupos" }),
    ).toBeInTheDocument();
    expect(listClusters).toHaveBeenCalled();
  });

  it("hides cluster summary section for citizens", async () => {
    render(
      <MemoryRouter>
        <IncidentsPage user={citizen} />
      </MemoryRouter>,
    );

    expect(await screen.findByText("No hay incidencias.")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Resumen de grupos" }),
    ).not.toBeInTheDocument();
    expect(listClusters).not.toHaveBeenCalled();
  });

  it("renders incidents in a table", async () => {
    listIncidents.mockResolvedValue(
      paginatedWithItems([
        {
          id: "i1",
          title: "Farola rota",
          description: "No enciende",
          address: "Plaza 1",
          latitude: null,
          longitude: null,
          status: "OPEN",
          categoryId: "cat-1",
          categoryName: "Alumbrado",
          reporterId: "citizen-1",
          assigneeId: null,
          assigneeName: null,
          attachments: [],
          createdAt: "2026-08-31T10:00:00.000Z",
          updatedAt: "2026-08-31T10:00:00.000Z",
        },
      ]),
    );

    render(
      <MemoryRouter>
        <IncidentsPage user={technician} />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("table")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Farola rota" })).toBeInTheDocument();
    expect(screen.getByText("Alumbrado")).toBeInTheDocument();
    expect(screen.getByText("Plaza 1")).toBeInTheDocument();
  });

  it("searches incidents with debounce", async () => {
    render(
      <MemoryRouter>
        <IncidentsPage user={technician} />
      </MemoryRouter>,
    );

    await screen.findByText("No hay incidencias.");

    const searchInput = screen.getByRole("searchbox", {
      name: "Buscar por título, descripción o dirección",
    });
    fireEvent.change(searchInput, { target: { value: "farola" } });

    await waitFor(
      () => {
        expect(listIncidents).toHaveBeenCalledWith(
          expect.objectContaining({ search: "farola", page: 1 }),
        );
      },
      { timeout: 1000 },
    );
  });

  it("sorts incidents when clicking a column header", async () => {
    listIncidents.mockResolvedValue(
      paginatedWithItems([
        {
          id: "i1",
          title: "Alpha",
          description: "d",
          address: "a",
          latitude: null,
          longitude: null,
          status: "OPEN",
          categoryId: null,
          categoryName: null,
          reporterId: "citizen-1",
          assigneeId: null,
          assigneeName: null,
          attachments: [],
          createdAt: "2026-08-31T10:00:00.000Z",
          updatedAt: "2026-08-31T10:00:00.000Z",
        },
      ]),
    );

    render(
      <MemoryRouter>
        <IncidentsPage user={technician} />
      </MemoryRouter>,
    );

    await screen.findByRole("table");

    fireEvent.click(screen.getByRole("button", { name: "Título" }));

    await waitFor(() => {
      expect(listIncidents).toHaveBeenCalledWith(
        expect.objectContaining({ sortBy: "title", sortDir: "asc", page: 1 }),
      );
    });
  });

  it("requests sort by priority when priority header is clicked", async () => {
    listIncidents.mockResolvedValue(
      paginatedWithItems([
        {
          id: "i1",
          title: "Alpha",
          description: "d",
          address: "a",
          latitude: null,
          longitude: null,
          status: "OPEN",
          priority: "HIGH",
          categoryId: null,
          categoryName: null,
          reporterId: "citizen-1",
          assigneeId: null,
          assigneeName: null,
          attachments: [],
          createdAt: "2026-08-31T10:00:00.000Z",
          updatedAt: "2026-08-31T10:00:00.000Z",
        },
      ]),
    );

    render(
      <MemoryRouter>
        <IncidentsPage user={technician} />
      </MemoryRouter>,
    );

    await screen.findByRole("table");

    fireEvent.click(screen.getByRole("button", { name: "Prioridad" }));

    await waitFor(() => {
      expect(listIncidents).toHaveBeenCalledWith(
        expect.objectContaining({
          sortBy: "priority",
          sortDir: "asc",
          page: 1,
        }),
      );
    });
  });

  it("filters by status and priority", async () => {
    listIncidents.mockResolvedValue(emptyPaginated());

    render(
      <MemoryRouter>
        <IncidentsPage user={technician} />
      </MemoryRouter>,
    );

    expect(
      await screen.findByLabelText("Filtrar por estado"),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText("Filtrar por prioridad"),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Filtrar por estado"), {
      target: { value: "OPEN" },
    });
    fireEvent.change(screen.getByLabelText("Filtrar por prioridad"), {
      target: { value: "HIGH" },
    });

    await waitFor(() => {
      expect(listIncidents).toHaveBeenCalledWith(
        expect.objectContaining({
          status: "OPEN",
          priority: "HIGH",
          page: 1,
        }),
      );
    });
  });

  it("hides priority filter for citizens", async () => {
    render(
      <MemoryRouter>
        <IncidentsPage user={citizen} />
      </MemoryRouter>,
    );

    expect(
      await screen.findByLabelText("Filtrar por estado"),
    ).toBeInTheDocument();
    expect(
      screen.queryByLabelText("Filtrar por prioridad"),
    ).not.toBeInTheDocument();
  });

  it("changes page from pagination controls", async () => {
    listIncidents.mockResolvedValue(
      paginatedWithItems(
        [
          {
            id: "i1",
            title: "One",
            description: "d",
            address: "a",
            latitude: null,
            longitude: null,
            status: "OPEN",
            categoryId: null,
            categoryName: null,
            reporterId: "citizen-1",
            assigneeId: null,
            assigneeName: null,
            attachments: [],
            createdAt: "2026-08-31T10:00:00.000Z",
            updatedAt: "2026-08-31T10:00:00.000Z",
          },
        ],
        { total: 15, page: 1 },
      ),
    );

    render(
      <MemoryRouter>
        <IncidentsPage user={technician} />
      </MemoryRouter>,
    );

    await screen.findByRole("table");

    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));

    await waitFor(() => {
      expect(listIncidents).toHaveBeenCalledWith(
        expect.objectContaining({ page: 2 }),
      );
    });
  });

  it("shows assignee column and filter for admin", async () => {
    listIncidents.mockResolvedValue(
      paginatedWithItems([
        {
          id: "i1",
          title: "Farola rota",
          description: "No enciende",
          address: "Plaza 1",
          latitude: null,
          longitude: null,
          status: "OPEN",
          categoryId: null,
          categoryName: null,
          reporterId: "citizen-1",
          assigneeId: "tech-1",
          assigneeName: "Técnico",
          attachments: [],
          createdAt: "2026-08-31T10:00:00.000Z",
          updatedAt: "2026-08-31T10:00:00.000Z",
        },
      ]),
    );

    render(
      <MemoryRouter>
        <IncidentsPage user={admin} />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("columnheader", { name: "Técnico asignado" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Técnico" })).toBeInTheDocument();
    expect(
      screen.getByLabelText("Filtrar por técnico asignado"),
    ).toBeInTheDocument();
    expect(listAssignees).toHaveBeenCalled();
  });

  it("hides assignee column and filter for technicians", async () => {
    render(
      <MemoryRouter>
        <IncidentsPage user={technician} />
      </MemoryRouter>,
    );

    await screen.findByText("No hay incidencias.");

    expect(
      screen.queryByRole("columnheader", { name: "Técnico asignado" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("Filtrar por técnico asignado"),
    ).not.toBeInTheDocument();
    expect(listAssignees).not.toHaveBeenCalled();
  });

  it("filters incidents by assignee for admin", async () => {
    render(
      <MemoryRouter>
        <IncidentsPage user={admin} />
      </MemoryRouter>,
    );

    await screen.findByLabelText("Filtrar por técnico asignado");

    fireEvent.change(screen.getByLabelText("Filtrar por técnico asignado"), {
      target: { value: "tech-1" },
    });

    await waitFor(() => {
      expect(listIncidents).toHaveBeenCalledWith(
        expect.objectContaining({ assigneeId: "tech-1", page: 1 }),
      );
    });
  });
});
