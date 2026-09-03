import { describe, expect, it } from "vitest";
import { LangChainGroqLlmService } from "./LangChainGroqLlmService.js";
import { NoOpLlmService } from "./NoOpLlmService.js";
import { createLlmService } from "./createLlmService.js";

describe("createLlmService", () => {
  it("returns NoOpLlmService when api key is empty", () => {
    const service = createLlmService("", "openai/gpt-oss-20b");
    expect(service).toBeInstanceOf(NoOpLlmService);
  });

  it("returns LangChainGroqLlmService when api key is provided", () => {
    const service = createLlmService("test-key", "openai/gpt-oss-20b");
    expect(service).toBeInstanceOf(LangChainGroqLlmService);
  });
});
