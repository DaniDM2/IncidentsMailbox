import { render, waitFor } from "@testing-library/react";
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

describe("IncidentClustersSection autoStartRecluster", () => {
  beforeEach(() => {
    listClusters.mockReset();
    reclusterIncidents.mockReset();
    pollClusterJob.mockReset();
    listClusters.mockResolvedValue([]);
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

  it("starts recluster when autoStartRecluster is true", async () => {
    render(
      <MemoryRouter>
        <IncidentClustersSection autoStartRecluster />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(reclusterIncidents).toHaveBeenCalledTimes(1);
    });
    expect(reclusterIncidents).toHaveBeenCalledWith(undefined);
  });

  it("does not auto-start when showReclusterAction is false", async () => {
    render(
      <MemoryRouter>
        <IncidentClustersSection
          autoStartRecluster
          showReclusterAction={false}
        />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(listClusters).toHaveBeenCalled();
    });
    expect(reclusterIncidents).not.toHaveBeenCalled();
  });
});
