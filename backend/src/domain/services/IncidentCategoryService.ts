import {
  toPublicIncidentCategory,
  type PublicIncidentCategory,
} from "../entities/IncidentCategory.js";
import type { Role } from "../entities/User.js";
import type { IncidentCategoryRepository } from "../repositories/IncidentCategoryRepository.js";

export type CategoryActor = {
  userId: string;
  role: Role;
};

export class IncidentCategoryService {
  constructor(
    private readonly categories: IncidentCategoryRepository,
  ) {}

  async list(_actor: CategoryActor): Promise<PublicIncidentCategory[]> {
    const rows = await this.categories.list();
    return rows.map(toPublicIncidentCategory);
  }
}
