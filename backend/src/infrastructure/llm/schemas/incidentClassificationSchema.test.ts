import { describe, expect, it } from "vitest";
import { incidentClassificationSchema } from "./incidentClassificationSchema.js";

describe("incidentClassificationSchema", () => {
  it("parses a valid classification object", () => {
    const result = incidentClassificationSchema.parse({
      categoryId: "cat-roads",
      priority: "HIGH",
    });

    expect(result).toEqual({
      categoryId: "cat-roads",
      priority: "HIGH",
    });
  });

  it("rejects missing fields", () => {
    expect(() =>
      incidentClassificationSchema.parse({ categoryId: "cat-roads" }),
    ).toThrow();
  });

  it("rejects non-string fields", () => {
    expect(() =>
      incidentClassificationSchema.parse({
        categoryId: 1,
        priority: "HIGH",
      }),
    ).toThrow();
  });
});
