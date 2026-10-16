import { describe, expect, it } from "vitest";
import { z } from "zod";
import { parseLlmJsonResponse } from "./parseLlmJsonResponse.js";

describe("parseLlmJsonResponse", () => {
  it("parses JSON text into an object", () => {
    expect(parseLlmJsonResponse('{"ok":true}')).toEqual({ ok: true });
  });

  it("returns Zod-validated data when the shape matches", () => {
    const schema = z.object({
      categoryId: z.string().nullable(),
      priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).nullable(),
    });

    expect(
      parseLlmJsonResponse(
        JSON.stringify({ categoryId: "cat-1", priority: "HIGH" }),
        schema,
      ),
    ).toEqual({ categoryId: "cat-1", priority: "HIGH" });
  });

  it("returns the raw object when Zod validation fails", () => {
    const schema = z.object({
      incidentIds: z.array(z.string()),
      summary: z.string(),
    });

    expect(
      parseLlmJsonResponse(
        JSON.stringify({
          name: "Baches",
          incidents: [{ id: "a1" }],
        }),
        schema,
      ),
    ).toEqual({
      name: "Baches",
      incidents: [{ id: "a1" }],
    });
  });
});
