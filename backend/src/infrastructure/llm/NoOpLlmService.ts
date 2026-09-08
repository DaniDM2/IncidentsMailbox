import { ServiceUnavailableError } from "../../domain/errors.js";
import type {
  LlmInvokeOptions,
  LlmMessage,
  LlmService,
  LlmStructuredSchema,
} from "../../domain/services/LlmService.js";

export class NoOpLlmService implements LlmService {
  isAvailable(): boolean {
    return false;
  }

  async invoke(
    _messages: LlmMessage[],
    _options?: LlmInvokeOptions,
  ): Promise<string> {
    throw new ServiceUnavailableError("LLM is not configured");
  }

  async invokeStructured(
    _messages: LlmMessage[],
    _schema: LlmStructuredSchema,
  ): Promise<Record<string, unknown>> {
    throw new ServiceUnavailableError("LLM is not configured");
  }
}
