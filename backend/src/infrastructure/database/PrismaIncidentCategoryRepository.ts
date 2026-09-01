import type { IncidentCategory as PrismaIncidentCategory } from "@prisma/client";
import type { IncidentCategory } from "../../domain/entities/IncidentCategory.js";
import type { IncidentCategoryRepository } from "../../domain/repositories/IncidentCategoryRepository.js";
import { prisma } from "./prisma.js";

function mapCategory(row: PrismaIncidentCategory): IncidentCategory {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class PrismaIncidentCategoryRepository
  implements IncidentCategoryRepository
{
  async list(): Promise<IncidentCategory[]> {
    const rows = await prisma.incidentCategory.findMany({
      orderBy: { name: "asc" },
    });
    return rows.map(mapCategory);
  }

  async findById(id: string): Promise<IncidentCategory | null> {
    const row = await prisma.incidentCategory.findUnique({ where: { id } });
    return row ? mapCategory(row) : null;
  }

  async findBySlug(slug: string): Promise<IncidentCategory | null> {
    const row = await prisma.incidentCategory.findUnique({ where: { slug } });
    return row ? mapCategory(row) : null;
  }
}
