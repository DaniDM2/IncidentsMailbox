import { describe, expect, it } from "vitest";
import {
  formatLlmFailureMessage,
  isLlmRateLimitError,
  LLM_RATE_LIMIT_USER_MESSAGE,
} from "./llmErrors.js";

describe("llmErrors", () => {
  it("detects Groq-style 429 TPM errors", () => {
    const raw =
      '429 {"error":{"message":"Rate limit reached for model `qwen/qwen3.8-27b` on tokens per minute (TPM): Limit 8000","type":"invalid_request_error","code":"rate_limit_exceeded"}}';
    expect(isLlmRateLimitError(raw)).toBe(true);
    expect(formatLlmFailureMessage(new Error(raw))).toBe(
      LLM_RATE_LIMIT_USER_MESSAGE,
    );
  });

  it("leaves unrelated errors unchanged", () => {
    expect(formatLlmFailureMessage(new Error("LLM did not return a JSON object"))).toBe(
      "LLM did not return a JSON object",
    );
  });
});
