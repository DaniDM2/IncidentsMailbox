import { ChatGroq } from "@langchain/groq";
import type {
  LlmInvokeOptions,
  LlmMessage,
  LlmService,
  LlmStructuredSchema,
} from "../../domain/services/LlmService.js";
import { parseLlmJsonResponse } from "./parseLlmJsonResponse.js";
import { resolveLlmStructuredSchema } from "./schemas/llmStructuredSchemas.js";

export class LangChainGroqLlmService implements LlmService {
  private readonly model: ChatGroq;

  constructor(
    apiKey: string,
    modelName: string,
  ) {
    this.model = new ChatGroq({
      apiKey,
      model: modelName,
      temperature: 0,
    });
  }

  isAvailable(): boolean {
    return true;
  }

  async invoke(
    messages: LlmMessage[],
    options?: LlmInvokeOptions,
  ): Promise<string> {
    // Avoid Groq response_format json_object for structured flows: this model
    // often returns json_validate_failed with empty failed_generation.
    // Callers that still pass responseFormat keep the option for simple pings.
    const callOptions =
      options?.responseFormat === "json_object"
        ? { response_format: { type: "json_object" as const } }
        : undefined;
    const response = await this.model.invoke(messages, callOptions);
    if (typeof response.content === "string") {
      return response.content;
    }
    if (Array.isArray(response.content)) {
      return response.content
        .map((part) => (typeof part === "string" ? part : part.text ?? ""))
        .join("");
    }
    return String(response.content);
  }

  async invokeStructured(
    messages: LlmMessage[],
    schema: LlmStructuredSchema,
  ): Promise<Record<string, unknown>> {
    const text = await this.invoke(messages);
    return parseLlmJsonResponse(text, resolveLlmStructuredSchema(schema));
  }
}
