import { ChatGroq } from "@langchain/groq";
import type {
  LlmInvokeOptions,
  LlmMessage,
  LlmService,
  LlmStructuredSchema,
} from "../../domain/services/LlmService.js";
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
    const zodSchema = resolveLlmStructuredSchema(schema);
    const structured = this.model.withStructuredOutput(zodSchema, {
      name: schema,
      method: "jsonMode",
    });
    const result = await structured.invoke(messages);
    return result as Record<string, unknown>;
  }
}
