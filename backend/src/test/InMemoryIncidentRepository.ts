import type {
  Incident,
  IncidentPriority,
  IncidentStatus,
} from "../domain/entities/Incident.js";
import type {
  CreateIncidentInput,
  IncidentListItem,
  IncidentRepository,
  IncidentSortField,
  ListIncidentsOptions,
  UpdateIncidentInput,
} from "../domain/repositories/IncidentRepository.js";
import type { PaginatedResult, SortDirection } from "../domain/repositories/Pagination.js";

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 10;
const DEFAULT_SORT_BY: IncidentSortField = "createdAt";
const DEFAULT_SORT_DIR: SortDirection = "desc";

const PRIORITY_RANK: Record<IncidentPriority, number> = {
  LOW: 0,
  MEDIUM: 1,
  HIGH: 2,
  CRITICAL: 3,
};

export class InMemoryIncidentRepository implements IncidentRepository {
  private incidents = new Map<string, Incident>();
  private categoryNames = new Map<string, string>();
  private assigneeNames = new Map<string, string>();
  private seq = 0;

  seed(incident: Incident): void {
    this.incidents.set(incident.id, { ...incident });
  }

  registerCategoryName(categoryId: string, name: string): void {
    this.categoryNames.set(categoryId, name);
  }

  registerAssigneeName(assigneeId: string, name: string): void {
    this.assigneeNames.set(assigneeId, name);
  }

  async list(options?: ListIncidentsOptions): Promise<PaginatedResult<IncidentListItem>> {
    return this.listFiltered(
      [...this.incidents.values()],
      options,
    );
  }

  async listByReporter(
    reporterId: string,
    options?: ListIncidentsOptions,
  ): Promise<PaginatedResult<IncidentListItem>> {
    return this.listFiltered(
      [...this.incidents.values()].filter(
        (incident) => incident.reporterId === reporterId,
      ),
      options,
    );
  }

  async findById(id: string): Promise<Incident | null> {
    const incident = this.incidents.get(id);
    return incident ? { ...incident } : null;
  }

  async create(input: CreateIncidentInput): Promise<Incident> {
    this.seq += 1;
    const now = new Date();
    const incident: Incident = {
      id: `incident-${this.seq}`,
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
      createdAt: now,
      updatedAt: now,
    };
    this.incidents.set(incident.id, incident);
    return { ...incident };
  }

  async update(id: string, input: UpdateIncidentInput): Promise<Incident> {
    const existing = this.incidents.get(id);
    if (!existing) {
      throw new Error(`Incident ${id} not found`);
    }
    const updated: Incident = {
      ...existing,
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.address !== undefined ? { address: input.address } : {}),
      ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
      ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
      ...(input.status !== undefined ? { status: input.status as IncidentStatus } : {}),
      ...(input.priority !== undefined
        ? { priority: input.priority as IncidentPriority }
        : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      ...(input.assigneeId !== undefined ? { assigneeId: input.assigneeId } : {}),
      updatedAt: new Date(),
    };
    this.incidents.set(id, updated);
    return { ...updated };
  }

  async delete(id: string): Promise<void> {
    this.incidents.delete(id);
  }

  private listFiltered(
    incidents: Incident[],
    options?: ListIncidentsOptions,
  ): PaginatedResult<IncidentListItem> {
    const page = options?.page ?? DEFAULT_PAGE;
    const pageSize = options?.pageSize ?? DEFAULT_PAGE_SIZE;
    const sortBy = options?.sortBy ?? DEFAULT_SORT_BY;
    const sortDir = options?.sortDir ?? DEFAULT_SORT_DIR;

    const filtered = incidents
      .filter((incident) => this.matchesCategory(incident, options))
      .filter((incident) => this.matchesAssignee(incident, options))
      .filter((incident) => this.matchesStatus(incident, options))
      .filter((incident) => this.matchesPriority(incident, options))
      .filter((incident) => this.matchesSearch(incident, options?.search));

    const sorted = [...filtered].sort((a, b) =>
      this.compareIncidents(a, b, sortBy, sortDir),
    );

    const start = (page - 1) * pageSize;
    const items = sorted.slice(start, start + pageSize).map((incident) =>
      this.toListItem(incident),
    );

    return {
      items,
      total: filtered.length,
      page,
      pageSize,
    };
  }

  private toListItem(incident: Incident): IncidentListItem {
    return {
      ...incident,
      categoryName: incident.categoryId
        ? (this.categoryNames.get(incident.categoryId) ?? null)
        : null,
      assigneeName: incident.assigneeId
        ? (this.assigneeNames.get(incident.assigneeId) ?? null)
        : null,
    };
  }

  private matchesCategory(
    incident: Incident,
    options?: ListIncidentsOptions,
  ): boolean {
    if (!options?.categoryId) return true;
    if (options.categoryId === "unclassified") {
      return incident.categoryId === null;
    }
    return incident.categoryId === options.categoryId;
  }

  private matchesAssignee(
    incident: Incident,
    options?: ListIncidentsOptions,
  ): boolean {
    if (!options?.assigneeId) return true;
    if (options.assigneeId === "unassigned") {
      return incident.assigneeId === null;
    }
    return incident.assigneeId === options.assigneeId;
  }

  private matchesStatus(
    incident: Incident,
    options?: ListIncidentsOptions,
  ): boolean {
    if (!options?.status) return true;
    return incident.status === options.status;
  }

  private matchesPriority(
    incident: Incident,
    options?: ListIncidentsOptions,
  ): boolean {
    if (!options?.priority) return true;
    return incident.priority === options.priority;
  }

  private matchesSearch(incident: Incident, search?: string): boolean {
    if (!search?.trim()) return true;
    const term = search.trim().toLowerCase();
    return (
      incident.title.toLowerCase().includes(term) ||
      incident.description.toLowerCase().includes(term) ||
      incident.address.toLowerCase().includes(term)
    );
  }

  private compareIncidents(
    a: Incident,
    b: Incident,
    sortBy: IncidentSortField,
    sortDir: SortDirection,
  ): number {
    let comparison = 0;

    switch (sortBy) {
      case "title":
        comparison = a.title.localeCompare(b.title);
        break;
      case "status":
        comparison = a.status.localeCompare(b.status);
        break;
      case "priority":
        comparison = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        break;
      case "createdAt":
        comparison = a.createdAt.getTime() - b.createdAt.getTime();
        break;
      case "category": {
        const aName = a.categoryId
          ? (this.categoryNames.get(a.categoryId) ?? "")
          : "";
        const bName = b.categoryId
          ? (this.categoryNames.get(b.categoryId) ?? "")
          : "";
        if (!aName && bName) return 1;
        if (aName && !bName) return -1;
        comparison = aName.localeCompare(bName);
        break;
      }
      case "assignee": {
        const aName = a.assigneeId
          ? (this.assigneeNames.get(a.assigneeId) ?? "")
          : "";
        const bName = b.assigneeId
          ? (this.assigneeNames.get(b.assigneeId) ?? "")
          : "";
        if (!aName && bName) return 1;
        if (aName && !bName) return -1;
        comparison = aName.localeCompare(bName);
        break;
      }
    }

    return sortDir === "asc" ? comparison : -comparison;
  }
}
