import type { IncidentCategory } from "../entities/IncidentCategory.js";

export interface IncidentCategoryRepository {
  list(): Promise<IncidentCategory[]>;
  findById(id: string): Promise<IncidentCategory | null>;
  findBySlug(slug: string): Promise<IncidentCategory | null>;
}
