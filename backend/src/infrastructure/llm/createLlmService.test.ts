import { describe, expect, it } from "vitest";
import { LangChainGroqLlmService } from "./LangChainGroqLlmService.js";
import { NoOpLlmService } from "./NoOpLlmService.js";
import { createLlmService } from "./createLlmService.js";

describe("createLlmService", () => {
  it("returns NoOpLlmService when api key is empty", () => {
    const service = createLlmService("", "qwen/qwen3.8-27b");
    expect(service).toBeInstanceOf(NoOpLlmService);
  });

  it("returns LangChainGroqLlmService when api key is provided", () => {
    const service = createLlmService("test-key", "qwen/qwen3.8-27b");
    expect(service).toBeInstanceOf(LangChainGroqLlmService);
  });
});
