import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { IncidentDetailPage } from "./IncidentDetailPage";

const getIncident = vi.fn();
const listAssignees = vi.fn();
const updateIncident = vi.fn();

vi.mock("../services/incidents", () => ({
  getIncident: (...args: unknown[]) => getIncident(...args),
  listAssignees: (...args: unknown[]) => listAssignees(...args),
  updateIncident: (...args: unknown[]) => updateIncident(...args),
  deleteIncident: vi.fn(),
}));

const technician = {
  id: "tech-1",
  email: "tecnico@mailbox.local",
  name: "Técnico",
  role: "TECHNICIAN" as const,
};

describe("IncidentDetailPage", () => {
  beforeEach(() => {
    getIncident.mockReset();
    listAssignees.mockReset();
    updateIncident.mockReset();
    getIncident.mockResolvedValue({
      id: "i1",
      title: "Farola rota",
      description: "No enciende",
      address: "Plaza 1",
      latitude: null,
      longitude: null,
      status: "OPEN",
      reporterId: "citizen-1",
      assigneeId: null,
      attachments: [],
      createdAt: "2026-08-31T10:00:00.000Z",
      updatedAt: "2026-08-31T10:00:00.000Z",
    });
    listAssignees.mockResolvedValue([
      {
        id: "tech-1",
        email: "tecnico@mailbox.local",
        name: "Técnico",
        role: "TECHNICIAN",
      },
    ]);
    updateIncident.mockResolvedValue({
      id: "i1",
      title: "Farola rota",
      description: "No enciende",
      address: "Plaza 1",
      latitude: null,
      longitude: null,
      status: "IN_PROGRESS",
      reporterId: "citizen-1",
      assigneeId: "tech-1",
      attachments: [],
      createdAt: "2026-08-31T10:00:00.000Z",
      updatedAt: "2026-08-31T10:05:00.000Z",
    });
  });

  it("lets technicians update status", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={["/incidents/i1"]}>
        <Routes>
          <Route
            path="/incidents/:id"
            element={<IncidentDetailPage user={technician} />}
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Estado"), "IN_PROGRESS");
    await user.selectOptions(screen.getByLabelText("Técnico asignado"), "tech-1");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => {
      expect(updateIncident).toHaveBeenCalledWith("i1", {
        status: "IN_PROGRESS",
        assigneeId: "tech-1",
      });
    });
  });
});
