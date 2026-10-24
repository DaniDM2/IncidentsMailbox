import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { StaffIncidentsSection } from "./StaffIncidentsSection";
import type { PaginatedIncidents } from "../services/incidents";
import { demoUsers } from "../test/users";

const listIncidents = vi.fn();
const listAssignees = vi.fn();
const listCategories = vi.fn();
const classifyIncidents = vi.fn();

vi.mock("../services/incidents", () => ({
  listIncidents: (...args: unknown[]) => listIncidents(...args),
  listAssignees: (...args: unknown[]) => listAssignees(...args),
  classifyIncidents: (...args: unknown[]) => classifyIncidents(...args),
}));

vi.mock("../services/categories", () => ({
  listCategories: (...args: unknown[]) => listCategories(...args),
}));

const { citizen, technician, admin } = demoUsers;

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

describe("StaffIncidentsSection", () => {
  beforeEach(() => {
    listIncidents.mockReset();
    listAssignees.mockReset();
    listCategories.mockReset();
    classifyIncidents.mockReset();
    listIncidents.mockResolvedValue(emptyPaginated());
    listAssignees.mockResolvedValue([
      {
        id: demoUsers.technician.id,
        email: demoUsers.technician.email,
        name: demoUsers.technician.name,
        role: "TECHNICIAN",
      },
    ]);
    listCategories.mockResolvedValue([]);
    classifyIncidents.mockResolvedValue({
      classified: 0,
      failed: 0,
      skipped: 0,
      results: [],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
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
        <StaffIncidentsSection user={technician} />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("table", { hidden: true }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("list", { name: /incidencias/i }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: "Farola rota" }).length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Alumbrado").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Plaza 1").length).toBeGreaterThanOrEqual(1);
  });

  it("searches incidents with debounce", async () => {
    render(
      <MemoryRouter>
        <StaffIncidentsSection user={technician} />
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
        <StaffIncidentsSection user={technician} />
      </MemoryRouter>,
    );

    await screen.findByRole("table", { hidden: true });

    fireEvent.click(
      screen.getByRole("button", { name: "Título", hidden: true }),
    );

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
        <StaffIncidentsSection user={technician} />
      </MemoryRouter>,
    );

    await screen.findByRole("table", { hidden: true });

    fireEvent.click(
      screen.getByRole("button", { name: "Prioridad", hidden: true }),
    );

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
        <StaffIncidentsSection user={technician} />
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
        <StaffIncidentsSection user={citizen} />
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
        <StaffIncidentsSection user={technician} />
      </MemoryRouter>,
    );

    await screen.findByRole("table", { hidden: true });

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
        <StaffIncidentsSection user={admin} />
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
        <StaffIncidentsSection user={technician} />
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
        <StaffIncidentsSection user={admin} />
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

  it("shows classify-all button for admin when nothing is selected", async () => {
    render(
      <MemoryRouter>
        <StaffIncidentsSection user={admin} />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("button", { name: "Clasificar no clasificadas" }),
    ).toBeInTheDocument();
  });

  it("hides classify button for technicians", async () => {
    render(
      <MemoryRouter>
        <StaffIncidentsSection user={technician} />
      </MemoryRouter>,
    );

    await screen.findByText("No hay incidencias.");

    expect(
      screen.queryByRole("button", { name: "Clasificar no clasificadas" }),
    ).not.toBeInTheDocument();
  });

  it("classifies all unclassified when admin clicks with no selection", async () => {
    classifyIncidents.mockResolvedValue({
      classified: 2,
      failed: 0,
      skipped: 0,
      results: [],
    });

    render(
      <MemoryRouter>
        <StaffIncidentsSection user={admin} />
      </MemoryRouter>,
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Clasificar no clasificadas" }),
    );

    await waitFor(() => {
      expect(classifyIncidents).toHaveBeenCalledWith({ allUnclassified: true });
    });
    expect(await screen.findByText("2 clasificadas")).toBeInTheDocument();
  });

  it("classifies selected incidents when selection is present", async () => {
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
          assigneeId: null,
          assigneeName: null,
          attachments: [],
          createdAt: "2026-08-31T10:00:00.000Z",
          updatedAt: "2026-08-31T10:00:00.000Z",
        },
      ]),
    );
    classifyIncidents.mockResolvedValue({
      classified: 1,
      failed: 0,
      skipped: 0,
      results: [],
    });

    render(
      <MemoryRouter>
        <StaffIncidentsSection user={admin} />
      </MemoryRouter>,
    );

    await screen.findByRole("table", { hidden: true });
    fireEvent.click(
      screen.getAllByRole("checkbox", {
        name: "Seleccionar Farola rota",
      })[0],
    );

    expect(
      screen.getByRole("button", { name: "Clasificar seleccionadas (1)" }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Clasificar seleccionadas (1)" }),
    );

    await waitFor(() => {
      expect(classifyIncidents).toHaveBeenCalledWith({ incidentIds: ["i1"] });
    });
  });
});
