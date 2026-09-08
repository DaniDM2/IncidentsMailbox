import type { LlmStructuredSchema } from "../../../domain/services/LlmService.js";
import { incidentClassificationSchema } from "./incidentClassificationSchema.js";

const schemas = {
  incident_classification: incidentClassificationSchema,
} as const;

export function resolveLlmStructuredSchema(schema: LlmStructuredSchema) {
  return schemas[schema];
}
