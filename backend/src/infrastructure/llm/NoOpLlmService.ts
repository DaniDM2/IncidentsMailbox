import { ServiceUnavailableError } from "../../domain/errors.js";
import type { LlmMessage, LlmService } from "../../domain/services/LlmService.js";

export class NoOpLlmService implements LlmService {
  isAvailable(): boolean {
    return false;
  }

  async invoke(_messages: LlmMessage[]): Promise<string> {
    throw new ServiceUnavailableError("LLM is not configured");
  }
}
