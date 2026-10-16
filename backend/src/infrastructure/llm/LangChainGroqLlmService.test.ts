import { beforeEach, describe, expect, it, vi } from "vitest";
import { LangChainGroqLlmService } from "./LangChainGroqLlmService.js";

const invokeMock = vi.fn();
const withStructuredOutputMock = vi.fn();

vi.mock("@langchain/groq", () => ({
  ChatGroq: vi.fn().mockImplementation(() => ({
    invoke: invokeMock,
    withStructuredOutput: withStructuredOutputMock,
  })),
}));

describe("LangChainGroqLlmService", () => {
  beforeEach(() => {
    invokeMock.mockReset();
    withStructuredOutputMock.mockReset();
  });

  it("reports as available", () => {
    const service = new LangChainGroqLlmService("test-key", "qwen/qwen3.8-27b");
    expect(service.isAvailable()).toBe(true);
  });

  it("returns string content from invoke", async () => {
    invokeMock.mockResolvedValue({ content: "pong" });
    const service = new LangChainGroqLlmService("test-key", "qwen/qwen3.8-27b");

    const result = await service.invoke([
      { role: "user", content: "Reply with exactly: pong" },
    ]);

    expect(result).toBe("pong");
    expect(invokeMock).toHaveBeenCalledWith(
      [{ role: "user", content: "Reply with exactly: pong" }],
      undefined,
    );
  });

  it("passes response_format when responseFormat is json_object", async () => {
    invokeMock.mockResolvedValue({ content: '{"ok":true}' });
    const service = new LangChainGroqLlmService("test-key", "qwen/qwen3.8-27b");

    await service.invoke(
      [{ role: "user", content: "Return JSON" }],
      { responseFormat: "json_object" },
    );

    expect(invokeMock).toHaveBeenCalledWith(
      [{ role: "user", content: "Return JSON" }],
      { response_format: { type: "json_object" } },
    );
  });

  it("joins array content parts", async () => {
    invokeMock.mockResolvedValue({
      content: [{ type: "text", text: "hello" }, " world"],
    });
    const service = new LangChainGroqLlmService("test-key", "qwen/qwen3.8-27b");

    const result = await service.invoke([{ role: "user", content: "hi" }]);

    expect(result).toBe("hello world");
  });

  it("invokeStructured uses plain invoke then parse+Zod", async () => {
    invokeMock.mockResolvedValue({
      content: JSON.stringify({
        categoryId: "cat-roads",
        priority: "HIGH",
      }),
    });
    const service = new LangChainGroqLlmService("test-key", "qwen/qwen3.8-27b");
    const messages = [{ role: "user" as const, content: "classify" }];

    const result = await service.invokeStructured(
      messages,
      "incident_classification",
    );

    expect(withStructuredOutputMock).not.toHaveBeenCalled();
    expect(invokeMock).toHaveBeenCalledWith(messages, undefined);
    expect(result).toEqual({
      categoryId: "cat-roads",
      priority: "HIGH",
    });
  });

  it("invokeStructured returns raw JSON when zod validation fails", async () => {
    invokeMock.mockResolvedValue({
      content: JSON.stringify({
        groups: [
          {
            name: "Baches",
            incidents: [{ id: "a1" }, { id: "a2" }],
          },
        ],
      }),
    });
    const service = new LangChainGroqLlmService("test-key", "qwen/qwen3.8-27b");

    const result = await service.invokeStructured(
      [{ role: "user", content: "cluster" }],
      "incident_clustering",
    );

    expect(result).toEqual({
      groups: [
        {
          name: "Baches",
          incidents: [{ id: "a1" }, { id: "a2" }],
        },
      ],
    });
  });
});
