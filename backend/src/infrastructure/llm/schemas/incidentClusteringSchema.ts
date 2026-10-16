import { z } from "zod";
import { clusterSummaryField } from "./shared/clusterSummaryField.js";

export const incidentClusteringSchema = z.object({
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
      'Groups of at least 5 similar incidents. Shape: {"incidentIds":["..."],"summary":"..."}',
    ),
});

export type IncidentClusteringLlmOutput = z.infer<
  typeof incidentClusteringSchema
>;
