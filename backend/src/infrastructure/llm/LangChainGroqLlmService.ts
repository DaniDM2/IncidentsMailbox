import { ChatGroq } from "@langchain/groq";
import type { LlmMessage, LlmService } from "../../domain/services/LlmService.js";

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

  async invoke(messages: LlmMessage[]): Promise<string> {
    const response = await this.model.invoke(messages);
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
}
