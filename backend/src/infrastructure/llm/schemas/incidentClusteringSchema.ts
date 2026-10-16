import { z } from "zod";
import { clusterSummaryField } from "./shared/clusterSummaryField.js";

export const incidentClusteringSchema = z.object({
  attachments: z
    .array(
      z.object({
        incidentId: z.string(),
        clusterIds: z
          .array(z.string())
          .describe("Single existing cluster id to join (use at most one)"),
      }),
    )
    .default([])
    .describe(
      "Ungrouped incidents that should join one existing cluster by id",
    ),
  groups: z
    .array(
      z.object({
        incidentIds: z
          .array(z.string())
          .describe(
            "Flat array of incident id strings only, e.g. [\"seed-1\",\"seed-2\"]",
          ),
        summary: clusterSummaryField(),
      }),
    )
    .describe(
      'New groups of at least 5 similar incidents. Shape: {"incidentIds":["..."],"summary":"..."}',
    ),
});

export type IncidentClusteringLlmOutput = z.infer<
  typeof incidentClusteringSchema
>;
