import type { IncidentCategory } from "../domain/entities/IncidentCategory.js";
import type { IncidentCategoryRepository } from "../domain/repositories/IncidentCategoryRepository.js";

export class InMemoryIncidentCategoryRepository
  implements IncidentCategoryRepository
{
  private categories = new Map<string, IncidentCategory>();

  seed(category: IncidentCategory): void {
    this.categories.set(category.id, { ...category });
  }

  async list(): Promise<IncidentCategory[]> {
    return [...this.categories.values()]
      .map((category) => ({ ...category }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async findById(id: string): Promise<IncidentCategory | null> {
    const category = this.categories.get(id);
    return category ? { ...category } : null;
  }

  async findBySlug(slug: string): Promise<IncidentCategory | null> {
    for (const category of this.categories.values()) {
      if (category.slug === slug) {
        return { ...category };
      }
    }
    return null;
  }
}
