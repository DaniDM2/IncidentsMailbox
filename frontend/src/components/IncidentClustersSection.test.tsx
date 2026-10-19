import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  formatReclusterFeedback,
  IncidentClustersSection,
} from "./IncidentClustersSection";

const listClusters = vi.fn();
const reclusterIncidents = vi.fn();
const pollClusterJob = vi.fn();

vi.mock("../services/clusters", () => ({
  listClusters: (...args: unknown[]) => listClusters(...args),
  reclusterIncidents: (...args: unknown[]) => reclusterIncidents(...args),
  pollClusterJob: (...args: unknown[]) => pollClusterJob(...args),
}));

describe("formatReclusterFeedback", () => {
  it("reports new groups and attachments", () => {
    expect(formatReclusterFeedback(2, 3)).toBe(
      "Reagrupado completado: 2 grupos nuevos, 3 incidencias unidas a existentes.",
    );
  });

  it("reports only attachments", () => {
    expect(formatReclusterFeedback(0, 1)).toBe(
      "Reagrupado completado: 1 incidencia unida a existentes.",
    );
  });

  it("reports empty outcome", () => {
    expect(formatReclusterFeedback(0, 0)).toBe(
      "Reagrupado completado: sin cambios (sin adjuntos ni grupos nuevos ≥5).",
    );
  });
});

describe("IncidentClustersSection autoReclusterToken", () => {
  beforeEach(() => {
    listClusters.mockReset();
    reclusterIncidents.mockReset();
    pollClusterJob.mockReset();
    listClusters.mockResolvedValue([]);
    Element.prototype.scrollIntoView = vi.fn();
    reclusterIncidents.mockResolvedValue({
      id: "job-1",
      status: "PENDING",
      createdById: "admin-1",
      incidentIds: [],
      error: null,
      result: null,
      createdAt: "2026-10-19T10:00:00.000Z",
      startedAt: null,
      completedAt: null,
    });
    pollClusterJob.mockResolvedValue({
      id: "job-1",
      status: "COMPLETED",
      createdById: "admin-1",
      incidentIds: [],
      error: null,
      result: { created: 1, attached: 0 },
      createdAt: "2026-10-19T10:00:00.000Z",
      startedAt: "2026-10-19T10:00:01.000Z",
      completedAt: "2026-10-19T10:00:02.000Z",
    });
  });

  it("starts recluster and shows feedback when token becomes positive", async () => {
    render(
      <MemoryRouter>
        <IncidentClustersSection autoReclusterToken={1} />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText("Reagrupando con IA…"),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(reclusterIncidents).toHaveBeenCalledTimes(1);
    });
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    expect(
      await screen.findByText(
        "Reagrupado completado: 1 grupo nuevo.",
      ),
    ).toBeInTheDocument();
  });

  it("auto-starts even when showReclusterAction is false", async () => {
    render(
      <MemoryRouter>
        <IncidentClustersSection
          autoReclusterToken={1}
          showReclusterAction={false}
        />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(reclusterIncidents).toHaveBeenCalledTimes(1);
    });
  });

  it("does not auto-start when token is zero", async () => {
    render(
      <MemoryRouter>
        <IncidentClustersSection autoReclusterToken={0} />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(listClusters).toHaveBeenCalled();
    });
    expect(reclusterIncidents).not.toHaveBeenCalled();
  });
});
