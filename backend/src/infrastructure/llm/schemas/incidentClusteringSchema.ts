import { z } from "zod";
import { clusterSummaryField } from "./shared/clusterSummaryField.js";

export const incidentClusteringSchema = z.object({
  groups: z
    .array(
      z.object({
        incidentIds: z
          .array(z.string())
          .describe("Ids of similar open incidents in this group"),
        summary: clusterSummaryField(),
      }),
    )
    .describe("Groups of at least 5 similar incidents"),
});

export type IncidentClusteringLlmOutput = z.infer<
  typeof incidentClusteringSchema
>;
