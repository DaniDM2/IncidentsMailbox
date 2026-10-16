import { describe, expect, it } from "vitest";
import { incidentClusteringSchema } from "./incidentClusteringSchema.js";

describe("incidentClusteringSchema", () => {
  it("defaults attachments when omitted", () => {
    const parsed = incidentClusteringSchema.parse({
      groups: [
        {
          incidentIds: ["a", "b", "c", "d", "e"],
          summary: "Cinco baches en Calle Mayor esta semana.",
        },
      ],
    });

    expect(parsed.attachments).toEqual([]);
    expect(parsed.groups).toHaveLength(1);
  });

  it("accepts attachments and groups", () => {
    const parsed = incidentClusteringSchema.parse({
      attachments: [{ incidentId: "a", clusterIds: ["c1"] }],
      groups: [],
    });

    expect(parsed.attachments).toEqual([
      { incidentId: "a", clusterIds: ["c1"] },
    ]);
    expect(parsed.groups).toEqual([]);
  });
});
