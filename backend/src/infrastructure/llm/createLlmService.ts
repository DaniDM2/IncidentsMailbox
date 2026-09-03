import type { LlmService } from "../../domain/services/LlmService.js";
import { LangChainGroqLlmService } from "./LangChainGroqLlmService.js";
import { NoOpLlmService } from "./NoOpLlmService.js";

const DEFAULT_MODEL = "openai/gpt-oss-20b";

export function createLlmService(
  apiKey = process.env.GROQ_API_KEY ?? "",
  modelName = process.env.GROQ_MODEL ?? DEFAULT_MODEL,
): LlmService {
  if (!apiKey.trim()) {
    return new NoOpLlmService();
  }
  return new LangChainGroqLlmService(apiKey, modelName);
}

export { DEFAULT_MODEL as DEFAULT_GROQ_MODEL };
