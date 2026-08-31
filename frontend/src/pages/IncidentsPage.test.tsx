import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { IncidentsPage } from "./IncidentsPage";

const listIncidents = vi.fn();

vi.mock("../services/incidents", () => ({
  listIncidents: (...args: unknown[]) => listIncidents(...args),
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

describe("IncidentsPage", () => {
  beforeEach(() => {
    listIncidents.mockReset();
    listIncidents.mockResolvedValue([]);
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
});
