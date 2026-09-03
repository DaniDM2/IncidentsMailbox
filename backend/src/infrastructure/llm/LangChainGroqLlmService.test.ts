import { beforeEach, describe, expect, it, vi } from "vitest";
import { LangChainGroqLlmService } from "./LangChainGroqLlmService.js";

const invokeMock = vi.fn();

vi.mock("@langchain/groq", () => ({
  ChatGroq: vi.fn().mockImplementation(() => ({
    invoke: invokeMock,
  })),
}));

describe("LangChainGroqLlmService", () => {
  beforeEach(() => {
    invokeMock.mockReset();
  });

  it("reports as available", () => {
    const service = new LangChainGroqLlmService("test-key", "openai/gpt-oss-20b");
    expect(service.isAvailable()).toBe(true);
  });

  it("returns string content from invoke", async () => {
    invokeMock.mockResolvedValue({ content: "pong" });
    const service = new LangChainGroqLlmService("test-key", "openai/gpt-oss-20b");

    const result = await service.invoke([
      { role: "user", content: "Reply with exactly: pong" },
    ]);

    expect(result).toBe("pong");
    expect(invokeMock).toHaveBeenCalledWith([
      { role: "user", content: "Reply with exactly: pong" },
    ]);
  });

  it("joins array content parts", async () => {
    invokeMock.mockResolvedValue({
      content: [{ type: "text", text: "hello" }, " world"],
    });
    const service = new LangChainGroqLlmService("test-key", "openai/gpt-oss-20b");

    const result = await service.invoke([{ role: "user", content: "hi" }]);

    expect(result).toBe("hello world");
  });
});
