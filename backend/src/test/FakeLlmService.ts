import type {
  LlmInvokeOptions,
  LlmMessage,
  LlmService,
  LlmStructuredSchema,
} from "../domain/services/LlmService.js";

export class FakeLlmService implements LlmService {
  private error: Error | null = null;
  lastMessages: LlmMessage[] = [];

  constructor(
    private response = "pong",
    private available = true,
  ) {}

  isAvailable(): boolean {
    return this.available;
  }

  setResponse(response: string): void {
    this.response = response;
    this.error = null;
  }

  setAvailable(available: boolean): void {
    this.available = available;
  }

  setError(error: Error): void {
    this.error = error;
  }

  async invoke(
    messages: LlmMessage[],
    _options?: LlmInvokeOptions,
  ): Promise<string> {
    this.lastMessages = messages;
    if (this.error) {
      throw this.error;
    }
    return this.response;
  }

  async invokeStructured(
    messages: LlmMessage[],
    _schema: LlmStructuredSchema,
  ): Promise<Record<string, unknown>> {
    this.lastMessages = messages;
    if (this.error) {
      throw this.error;
    }
    const parsed: unknown = JSON.parse(this.response);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      throw new Error("Expected a JSON object from LLM");
    }
    return parsed as Record<string, unknown>;
  }
}
