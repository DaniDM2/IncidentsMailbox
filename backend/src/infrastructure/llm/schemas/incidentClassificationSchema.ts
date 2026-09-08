import { z } from "zod";

export const incidentClassificationSchema = z.object({
  categoryId: z
    .string()
    .describe("Must be one of the category ids from the provided list"),
  priority: z
    .string()
    .describe("Must be exactly one of: LOW, MEDIUM, HIGH, CRITICAL"),
});

export type IncidentClassificationLlmOutput = z.infer<
  typeof incidentClassificationSchema
>;
