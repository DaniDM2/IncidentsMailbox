import { describe, expect, it } from "vitest";
import { parseJsonObject } from "./parseJsonObject.js";

describe("parseJsonObject", () => {
  it("parses a plain JSON object", () => {
    expect(parseJsonObject('{"ok":true}')).toEqual({ ok: true });
  });

  it("parses fenced json", () => {
    expect(parseJsonObject('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });

  it("extracts object from surrounding text", () => {
    expect(parseJsonObject('Here you go:\n{"ok":true}\nThanks')).toEqual({
      ok: true,
    });
  });

  it("throws when no JSON object is present", () => {
    expect(() => parseJsonObject("not json")).toThrow(
      "LLM did not return a JSON object",
    );
  });
});
