import type { IncidentAttachment as PrismaAttachment } from "@prisma/client";
import type { IncidentAttachment } from "../../domain/entities/IncidentAttachment.js";
import type {
  CreateIncidentAttachmentInput,
  IncidentAttachmentRepository,
} from "../../domain/repositories/IncidentAttachmentRepository.js";
import { prisma } from "./prisma.js";

function mapAttachment(row: PrismaAttachment): IncidentAttachment {
  return {
    id: row.id,
    incidentId: row.incidentId,
    fileName: row.fileName,
    mimeType: row.mimeType,
    storageKey: row.storageKey,
    sizeBytes: row.sizeBytes,
    createdAt: row.createdAt,
  };
}

export class PrismaIncidentAttachmentRepository
  implements IncidentAttachmentRepository
{
  async listByIncident(incidentId: string): Promise<IncidentAttachment[]> {
    const rows = await prisma.incidentAttachment.findMany({
      where: { incidentId },
      orderBy: { createdAt: "asc" },
    });
    return rows.map(mapAttachment);
  }

  async findById(id: string): Promise<IncidentAttachment | null> {
    const row = await prisma.incidentAttachment.findUnique({ where: { id } });
    return row ? mapAttachment(row) : null;
  }

  async create(
    input: CreateIncidentAttachmentInput,
  ): Promise<IncidentAttachment> {
    const row = await prisma.incidentAttachment.create({
      data: {
        incidentId: input.incidentId,
        fileName: input.fileName,
        mimeType: input.mimeType,
        storageKey: input.storageKey,
        sizeBytes: input.sizeBytes,
      },
    });
    return mapAttachment(row);
  }

  async delete(id: string): Promise<void> {
    await prisma.incidentAttachment.delete({ where: { id } });
  }

  async deleteByIncident(incidentId: string): Promise<void> {
    await prisma.incidentAttachment.deleteMany({ where: { incidentId } });
  }
}
