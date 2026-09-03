import type { LlmMessage, LlmService } from "../domain/services/LlmService.js";

export class FakeLlmService implements LlmService {
  constructor(
    private response = "pong",
    private available = true,
  ) {}

  isAvailable(): boolean {
    return this.available;
  }

  setResponse(response: string): void {
    this.response = response;
  }

  setAvailable(available: boolean): void {
    this.available = available;
  }

  async invoke(_messages: LlmMessage[]): Promise<string> {
    return this.response;
  }
}
