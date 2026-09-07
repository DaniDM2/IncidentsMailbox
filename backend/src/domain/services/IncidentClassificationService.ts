import type { IncidentCategoryRepository } from "../repositories/IncidentCategoryRepository.js";
import type { LlmService } from "./LlmService.js";

export class IncidentClassificationService {
  constructor(
    private readonly llm: LlmService,
    private readonly categories: IncidentCategoryRepository,
  ) {}

  isAvailable(): boolean {
    return this.llm.isAvailable();
  }

  async classify(title: string, description: string): Promise<string | null> {
    if (!this.llm.isAvailable()) {
      return null;
    }

    const categories = await this.categories.list();
    if (categories.length === 0) {
      return null;
    }

    const catalog = categories
      .map((category) => `- id: ${category.id} | name: ${category.name}`)
      .join("\n");

    try {
      const raw = await this.llm.invoke(
        [
          {
            role: "system",
            content: [
              "You classify citizen incident reports into exactly one category.",
              "Reply with a JSON object only: {\"categoryId\":\"...\"}.",
              "The categoryId must be one of the ids from this list:",
              "categoryName are in spanish, so you should classify the incident in the category that is most similar to the incident Title and Description.",
              catalog,
            ].join("\n"),
          },
          {
            role: "user",
            content: `Title: ${title}\nDescription: ${description}`,
          },
        ],
        { responseFormat: "json_object" },
      );

      const parsed = JSON.parse(raw) as { categoryId?: unknown };
      if (typeof parsed.categoryId !== "string") {
        return null;
      }

      const allowed = new Set(categories.map((category) => category.id));
      return allowed.has(parsed.categoryId) ? parsed.categoryId : null;
    } catch {
      return null;
    }
  }
}
