import type { ZodType } from "zod";
import { parseJsonObject } from "./parseJsonObject.js";

/**
 * Two explicit steps over an LLM text reply:
 * 1) Syntax: extract/parse a JSON object from raw model text.
 * 2) Shape: optionally validate with Zod; if it fails, keep the raw object
 *    so callers (e.g. clustering) can normalize alternate shapes.
 */
export function parseLlmJsonResponse(
  text: string,
  schema?: ZodType,
): Record<string, unknown> {
  const parsed = parseJsonObject(text);
  if (!schema) {
    return parsed;
  }
  const validated = schema.safeParse(parsed);
  if (validated.success) {
    return validated.data as Record<string, unknown>;
  }
  return parsed;
}
