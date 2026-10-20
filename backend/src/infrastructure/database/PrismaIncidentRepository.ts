import type {
  Incident,
  IncidentPriority,
  IncidentStatus,
} from "../../domain/entities/Incident.js";
import type {
  CreateIncidentInput,
  IncidentListItem,
  IncidentRepository,
  IncidentSortField,
  ListIncidentsOptions,
  UpdateIncidentInput,
} from "../../domain/repositories/IncidentRepository.js";
import type { PaginatedResult, SortDirection } from "../../domain/repositories/Pagination.js";
import { prisma } from "./prisma.js";

function mapIncident(
  row: {
    id: string;
    title: string;
    description: string;
    address: string;
    latitude: number | null;
    longitude: number | null;
    status: string;
    priority: string;
    categoryId: string | null;
    reporterId: string;
    assigneeId: string | null;
    createdAt: Date;
    updatedAt: Date;
    category: { name: string } | null;
    assignee: { name: string } | null;
  },
): IncidentListItem {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    address: row.address,
    latitude: row.latitude,
    longitude: row.longitude,
    status: row.status as IncidentStatus,
    priority: row.priority as IncidentPriority,
    categoryId: row.categoryId,
    reporterId: row.reporterId,
    assigneeId: row.assigneeId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    categoryName: row.category?.name ?? null,
    assigneeName: row.assignee?.name ?? null,
  };
}

function mapIncidentWithoutRelations(
  row: {
    id: string;
    title: string;
    description: string;
    address: string;
    latitude: number | null;
    longitude: number | null;
    status: string;
    priority: string;
    categoryId: string | null;
    reporterId: string;
    assigneeId: string | null;
    createdAt: Date;
    updatedAt: Date;
  },
): IncidentListItem {
  return mapIncident({ ...row, category: null, assignee: null });
}

function buildWhere(
  options?: ListIncidentsOptions,
  reporterId?: string,
) {
  const where: {
    reporterId?: string;
    categoryId?: string | null;
    assigneeId?: string | null;
    status?: IncidentStatus;
    priority?: IncidentPriority;
    OR?: Array<{
      title?: { contains: string; mode: "insensitive" };
      description?: { contains: string; mode: "insensitive" };
      address?: { contains: string; mode: "insensitive" };
    }>;
  } = {};

  if (reporterId) {
    where.reporterId = reporterId;
  }
  if (options?.categoryId === "unclassified") {
    where.categoryId = null;
  } else if (options?.categoryId) {
    where.categoryId = options.categoryId;
  }
  if (options?.assigneeId === "unassigned") {
    where.assigneeId = null;
  } else if (options?.assigneeId) {
    where.assigneeId = options.assigneeId;
  }
  if (options?.status) {
    where.status = options.status;
  }
  if (options?.priority) {
    where.priority = options.priority;
  }
  if (options?.search?.trim()) {
    const term = options.search.trim();
    where.OR = [
      { title: { contains: term, mode: "insensitive" } },
      { description: { contains: term, mode: "insensitive" } },
      { address: { contains: term, mode: "insensitive" } },
    ];
  }

  return where;
}

function buildOrderBy(
  sortBy: IncidentSortField,
  sortDir: SortDirection,
) {
  switch (sortBy) {
    case "title":
      return { title: sortDir };
    case "status":
      return { status: sortDir };
    case "priority":
      return { priority: sortDir };
    case "category":
      return { category: { name: sortDir } };
    case "assignee":
      return { assignee: { name: sortDir } };
    case "createdAt":
    default:
      return { createdAt: sortDir };
  }
}

export class PrismaIncidentRepository implements IncidentRepository {
  async list(options?: ListIncidentsOptions): Promise<PaginatedResult<IncidentListItem>> {
    return this.listInternal(options);
  }

  async listByReporter(
    reporterId: string,
    options?: ListIncidentsOptions,
  ): Promise<PaginatedResult<IncidentListItem>> {
    return this.listInternal(options, reporterId);
  }

  private async listInternal(
    options?: ListIncidentsOptions,
    reporterId?: string,
  ): Promise<PaginatedResult<IncidentListItem>> {
    const page = options?.page ?? 1;
    const pageSize = options?.pageSize ?? 10;
    const sortBy = options?.sortBy ?? "createdAt";
    const sortDir = options?.sortDir ?? "desc";
    const where = buildWhere(options, reporterId);
    const orderBy = buildOrderBy(sortBy, sortDir);

    const [rows, total] = await Promise.all([
      prisma.incident.findMany({
        where,
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { category: true, assignee: true },
      }),
      prisma.incident.count({ where }),
    ]);

    return {
      items: rows.map(mapIncident),
      total,
      page,
      pageSize,
    };
  }

  async findById(id: string): Promise<Incident | null> {
    const row = await prisma.incident.findUnique({ where: { id } });
    return row ? mapIncidentWithoutRelations(row) : null;
  }

  async create(input: CreateIncidentInput): Promise<Incident> {
    const row = await prisma.incident.create({
      data: {
        title: input.title,
        description: input.description,
        address: input.address,
        latitude: input.latitude,
        longitude: input.longitude,
        status: input.status,
        priority: input.priority,
        categoryId: input.categoryId ?? null,
        reporterId: input.reporterId,
        assigneeId: input.assigneeId,
      },
    });
    return mapIncidentWithoutRelations(row);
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
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(input.categoryId !== undefined
          ? { categoryId: input.categoryId }
          : {}),
        ...(input.assigneeId !== undefined
          ? { assigneeId: input.assigneeId }
          : {}),
      },
    });
    return mapIncidentWithoutRelations(row);
  }

  async delete(id: string): Promise<void> {
    await prisma.incident.delete({ where: { id } });
  }
}
