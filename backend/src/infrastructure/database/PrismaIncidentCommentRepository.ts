import type { IncidentComment as PrismaComment } from "@prisma/client";
import type { IncidentComment } from "../../domain/entities/IncidentComment.js";
import type {
  CreateIncidentCommentInput,
  IncidentCommentRepository,
} from "../../domain/repositories/IncidentCommentRepository.js";
import { prisma } from "./prisma.js";

function mapComment(row: PrismaComment): IncidentComment {
  return {
    id: row.id,
    incidentId: row.incidentId,
    authorId: row.authorId,
    body: row.body,
    kind: row.kind,
    createdAt: row.createdAt,
  };
}

export class PrismaIncidentCommentRepository
  implements IncidentCommentRepository
{
  async create(input: CreateIncidentCommentInput): Promise<IncidentComment> {
    const row = await prisma.incidentComment.create({
      data: {
        incidentId: input.incidentId,
        authorId: input.authorId,
        body: input.body,
        kind: input.kind,
      },
    });
    return mapComment(row);
  }

  async listByIncident(incidentId: string): Promise<IncidentComment[]> {
    const rows = await prisma.incidentComment.findMany({
      where: { incidentId },
      orderBy: { createdAt: "asc" },
    });
    return rows.map(mapComment);
  }
}
