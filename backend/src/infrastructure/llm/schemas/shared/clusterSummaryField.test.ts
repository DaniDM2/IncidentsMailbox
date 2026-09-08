import { describe, expect, it } from "vitest";
import { clusterSummarySchema } from "../clusterSummarySchema.js";
import { incidentClusteringSchema } from "../incidentClusteringSchema.js";
import { CLUSTER_SUMMARY_DESCRIPTION } from "./clusterSummaryField.js";

describe("cluster summary field helper", () => {
  it("reuses the same description in both schemas", () => {
    const clusteringSummary =
      incidentClusteringSchema.shape.groups.element.shape.summary.description;
    const aloneSummary = clusterSummarySchema.shape.summary.description;

    expect(clusteringSummary).toBe(CLUSTER_SUMMARY_DESCRIPTION);
    expect(aloneSummary).toBe(CLUSTER_SUMMARY_DESCRIPTION);
  });
});
