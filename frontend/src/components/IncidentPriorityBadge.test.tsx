import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { IncidentPriorityBadge } from "./IncidentPriorityBadge";
import { priorityBadgeClasses } from "../pages/incidentLabels";

describe("IncidentPriorityBadge", () => {
  it("renders each priority with its colored badge class", () => {
    const priorities = [
      ["LOW", "Baja"],
      ["MEDIUM", "Media"],
      ["HIGH", "Alta"],
      ["CRITICAL", "Crítica"],
    ] as const;

    for (const [priority, label] of priorities) {
      const { unmount } = render(<IncidentPriorityBadge priority={priority} />);
      const badge = screen.getByText(label);

      for (const className of priorityBadgeClasses[priority].split(" ")) {
        expect(badge).toHaveClass(className);
      }

      unmount();
    }
  });
});
