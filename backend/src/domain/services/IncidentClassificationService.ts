import type { IncidentCategoryRepository } from "../repositories/IncidentCategoryRepository.js";
import type { IncidentPriority } from "../entities/Incident.js";
import type { LlmService } from "./LlmService.js";

export type ClassificationResult = {
  categoryId: string | null;
  priority: IncidentPriority | null;
};

const PRIORITIES: readonly IncidentPriority[] = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
];

function isPriority(value: unknown): value is IncidentPriority {
  return (
    typeof value === "string" &&
    PRIORITIES.includes(value as IncidentPriority)
  );
}

export class IncidentClassificationService {
  constructor(
    private readonly llm: LlmService,
    private readonly categories: IncidentCategoryRepository,
  ) {}

  isAvailable(): boolean {
    return this.llm.isAvailable();
  }

  async classify(
    title: string,
    description: string,
  ): Promise<ClassificationResult> {
    if (!this.llm.isAvailable()) {
      return { categoryId: null, priority: null };
    }

    const categories = await this.categories.list();
    if (categories.length === 0) {
      return { categoryId: null, priority: null };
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
              "You classify citizen incident reports.",
              'Reply with a JSON object only: {"categoryId":"...","priority":"..."}.',
              "The categoryId must be one of the ids from this list:",
              catalog,
              "categoryName are in spanish, so you should classify the incident in the category that is most similar to the incident Title and Description.",       
              'priority must be exactly one of: LOW, MEDIUM, HIGH, CRITICAL.',
              "Choose priority from urgency/impact implied by the title and description.",
            ].join("\n"),
          },
          {
            role: "user",
            content: `Title: ${title}\nDescription: ${description}`,
          },
        ],
        { responseFormat: "json_object" },
      );

      const parsed = JSON.parse(raw) as {
        categoryId?: unknown;
        priority?: unknown;
      };

      const allowed = new Set(categories.map((category) => category.id));
      const categoryId =
        typeof parsed.categoryId === "string" &&
        allowed.has(parsed.categoryId)
          ? parsed.categoryId
          : null;
      const priority = isPriority(parsed.priority) ? parsed.priority : null;

      return { categoryId, priority };
    } catch {
      return { categoryId: null, priority: null };
    }
  }
}
