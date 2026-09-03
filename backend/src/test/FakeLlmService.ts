import type {
  LlmInvokeOptions,
  LlmMessage,
  LlmService,
} from "../domain/services/LlmService.js";

export class FakeLlmService implements LlmService {
  private error: Error | null = null;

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
    _messages: LlmMessage[],
    _options?: LlmInvokeOptions,
  ): Promise<string> {
    if (this.error) {
      throw this.error;
    }
    return this.response;
  }
}
