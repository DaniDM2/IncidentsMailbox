import { z } from "zod";
import { clusterSummaryField } from "./shared/clusterSummaryField.js";

export const clusterSummarySchema = z.object({
  summary: clusterSummaryField(),
});

export type ClusterSummaryLlmOutput = z.infer<typeof clusterSummarySchema>;
