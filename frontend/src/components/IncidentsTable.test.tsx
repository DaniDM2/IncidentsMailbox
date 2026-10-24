import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { IncidentsTable } from "./IncidentsTable";
import type { PublicIncident } from "../services/incidents";

const sampleIncidents: PublicIncident[] = [
  {
    id: "i1",
    title: "Farola rota",
    description: "No enciende",
    address: "Calle Mayor 1",
    latitude: null,
    longitude: null,
    status: "OPEN",
    priority: "HIGH",
    categoryId: "c1",
    categoryName: "Alumbrado",
    reporterId: "r1",
    assigneeId: null,
    assigneeName: null,
    attachments: [],
    createdAt: "2026-08-31T10:00:00.000Z",
    updatedAt: "2026-08-31T10:00:00.000Z",
  },
];

describe("IncidentsTable", () => {
  it("renders both a mobile list and a desktop table", () => {
    render(
      <MemoryRouter>
        <IncidentsTable
          incidents={sampleIncidents}
          sortBy="createdAt"
          sortDir="desc"
          onSort={vi.fn()}
        />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("list", { name: /incidencias/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("table", { hidden: true })).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: /farola rota/i }).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it("calls onSort from the mobile sort controls", async () => {
    const user = userEvent.setup();
    const onSort = vi.fn();

    render(
      <MemoryRouter>
        <IncidentsTable
          incidents={sampleIncidents}
          sortBy="createdAt"
          sortDir="desc"
          onSort={onSort}
        />
      </MemoryRouter>,
    );

    await user.selectOptions(
      screen.getByLabelText(/ordenar por/i),
      "title",
    );
    expect(onSort).toHaveBeenCalledWith("title");

    await user.click(
      screen.getByRole("button", { name: /cambiar dirección de orden/i }),
    );
    expect(onSort).toHaveBeenCalledWith("createdAt");
  });

  it("toggles selection from the mobile list when selectable", async () => {
    const user = userEvent.setup();
    const onSelectionChange = vi.fn();

    render(
      <MemoryRouter>
        <IncidentsTable
          incidents={sampleIncidents}
          sortBy="createdAt"
          sortDir="desc"
          onSort={vi.fn()}
          selectable
          selectedIds={new Set()}
          onSelectionChange={onSelectionChange}
        />
      </MemoryRouter>,
    );

    const list = screen.getByRole("list", { name: /incidencias/i });
    await user.click(
      within(list).getByRole("checkbox", { name: /seleccionar farola rota/i }),
    );

    expect(onSelectionChange).toHaveBeenCalledWith(new Set(["i1"]));
  });
});
