import { describe, expect, it } from "vitest";
import { formatReclusterFeedback } from "./IncidentClustersSection";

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
