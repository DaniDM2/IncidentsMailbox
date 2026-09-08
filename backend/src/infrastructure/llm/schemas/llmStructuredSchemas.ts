import type { LlmStructuredSchema } from "../../../domain/services/LlmService.js";
import { clusterAttachmentSchema } from "./clusterAttachmentSchema.js";
import { clusterSummarySchema } from "./clusterSummarySchema.js";
import { incidentClassificationSchema } from "./incidentClassificationSchema.js";
import { incidentClusteringSchema } from "./incidentClusteringSchema.js";

const schemas = {
  incident_classification: incidentClassificationSchema,
  incident_clustering: incidentClusteringSchema,
  cluster_summary: clusterSummarySchema,
  cluster_attachment: clusterAttachmentSchema,
} as const satisfies Record<LlmStructuredSchema, unknown>;

export function resolveLlmStructuredSchema(schema: LlmStructuredSchema) {
  return schemas[schema];
}
