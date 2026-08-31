import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { IncidentStatusBadge } from "./IncidentStatusBadge";
import { statusBadgeClasses } from "../pages/incidentLabels";

describe("IncidentStatusBadge", () => {
  it("renders each status with its colored badge class", () => {
    const statuses = [
      ["OPEN", "Abierta"],
      ["IN_PROGRESS", "En progreso"],
      ["RESOLVED", "Resuelta"],
      ["CLOSED", "Cerrada"],
    ] as const;

    for (const [status, label] of statuses) {
      const { unmount } = render(<IncidentStatusBadge status={status} />);
      const badge = screen.getByText(label);

      for (const className of statusBadgeClasses[status].split(" ")) {
        expect(badge).toHaveClass(className);
      }

      unmount();
    }
  });
});
