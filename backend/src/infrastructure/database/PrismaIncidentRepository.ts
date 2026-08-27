import type {
  Incident as PrismaIncident,
  IncidentAttachment as PrismaAttachment,
  IncidentStatus as PrismaIncidentStatus,
} from "@prisma/client";
import type {
  Incident,
  IncidentStatus,
} from "../../domain/entities/Incident.js";
import type {
  CreateIncidentInput,
  IncidentRepository,
  UpdateIncidentInput,
} from "../../domain/repositories/IncidentRepository.js";
import { prisma } from "./prisma.js";

function mapIncident(row: PrismaIncident): Incident {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    address: row.address,
    latitude: row.latitude,
    longitude: row.longitude,
    status: row.status as IncidentStatus,
    reporterId: row.reporterId,
    assigneeId: row.assigneeId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class PrismaIncidentRepository implements IncidentRepository {
  async list(): Promise<Incident[]> {
    const rows = await prisma.incident.findMany({
      orderBy: { createdAt: "desc" },
    });
    return rows.map(mapIncident);
  }

  async listByReporter(reporterId: string): Promise<Incident[]> {
    const rows = await prisma.incident.findMany({
      where: { reporterId },
      orderBy: { createdAt: "desc" },
    });
    return rows.map(mapIncident);
  }

  async findById(id: string): Promise<Incident | null> {
    const row = await prisma.incident.findUnique({ where: { id } });
    return row ? mapIncident(row) : null;
  }

  async create(input: CreateIncidentInput): Promise<Incident> {
    const row = await prisma.incident.create({
      data: {
        title: input.title,
        description: input.description,
        address: input.address,
        latitude: input.latitude,
        longitude: input.longitude,
        status: input.status as PrismaIncidentStatus,
        reporterId: input.reporterId,
        assigneeId: input.assigneeId,
      },
    });
    return mapIncident(row);
  }

  async update(id: string, input: UpdateIncidentInput): Promise<Incident> {
    const row = await prisma.incident.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.address !== undefined ? { address: input.address } : {}),
        ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
        ...(input.longitude !== undefined
          ? { longitude: input.longitude }
          : {}),
        ...(input.status !== undefined
          ? { status: input.status as PrismaIncidentStatus }
          : {}),
        ...(input.assigneeId !== undefined
          ? { assigneeId: input.assigneeId }
          : {}),
      },
    });
    return mapIncident(row);
  }

  async delete(id: string): Promise<void> {
    await prisma.incident.delete({ where: { id } });
  }
}
