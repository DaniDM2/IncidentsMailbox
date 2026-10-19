import type {
  ClusterJob,
  ClusterJobResult,
} from "../../domain/entities/ClusterJob.js";
import type {
  ClusterJobRepository,
  CreateClusterJobInput,
  UpdateClusterJobInput,
} from "../../domain/repositories/ClusterJobRepository.js";
import { prisma } from "./prisma.js";
import type { ClusterJob as PrismaClusterJob, Prisma } from "@prisma/client";

function mapResult(value: Prisma.JsonValue | null): ClusterJobResult | null {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value) ||
    typeof (value as { created?: unknown }).created !== "number" ||
    typeof (value as { attached?: unknown }).attached !== "number"
  ) {
    return null;
  }
  const result = value as { created: number; attached: number };
  return { created: result.created, attached: result.attached };
}

function mapJob(row: PrismaClusterJob): ClusterJob {
  return {
    id: row.id,
    status: row.status,
    createdById: row.createdById,
    incidentIds: [...row.incidentIds],
    error: row.error,
    result: mapResult(row.resultJson),
    createdAt: row.createdAt,
    startedAt: row.startedAt,
    completedAt: row.completedAt,
  };
}

export class PrismaClusterJobRepository implements ClusterJobRepository {
  async create(input: CreateClusterJobInput): Promise<ClusterJob> {
    const row = await prisma.clusterJob.create({
      data: {
        createdById: input.createdById,
        incidentIds: input.incidentIds,
      },
    });
    return mapJob(row);
  }

  async findById(id: string): Promise<ClusterJob | null> {
    const row = await prisma.clusterJob.findUnique({ where: { id } });
    return row ? mapJob(row) : null;
  }

  async hasActive(): Promise<boolean> {
    const row = await prisma.clusterJob.findFirst({
      where: { status: { in: ["PENDING", "RUNNING"] } },
      select: { id: true },
    });
    return row !== null;
  }

  async update(id: string, input: UpdateClusterJobInput): Promise<ClusterJob> {
    const row = await prisma.clusterJob.update({
      where: { id },
      data: {
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.error !== undefined ? { error: input.error } : {}),
        ...(input.result !== undefined
          ? {
              resultJson:
                input.result === null
                  ? undefined
                  : (input.result as Prisma.InputJsonValue),
            }
          : {}),
        ...(input.startedAt !== undefined ? { startedAt: input.startedAt } : {}),
        ...(input.completedAt !== undefined
          ? { completedAt: input.completedAt }
          : {}),
      },
    });
    return mapJob(row);
  }
}
