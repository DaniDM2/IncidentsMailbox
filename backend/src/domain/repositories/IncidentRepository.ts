import type {
  Incident,
  IncidentPriority,
  IncidentStatus,
} from "../entities/Incident.js";
import type { PaginatedResult, SortDirection } from "./Pagination.js";

export type IncidentSortField =
  | "title"
  | "status"
  | "createdAt"
  | "category"
  | "assignee"
  | "priority";

export type IncidentListItem = Incident & {
  categoryName: string | null;
  assigneeName: string | null;
};

export type ListIncidentsOptions = {
  categoryId?: string;
  assigneeId?: string;
  status?: IncidentStatus;
  priority?: IncidentPriority;
  page?: number;
  pageSize?: number;
  sortBy?: IncidentSortField;
  sortDir?: SortDirection;
  search?: string;
};

export type CreateIncidentInput = {
  title: string;
  description: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  status: IncidentStatus;
  priority: IncidentPriority;
  categoryId?: string | null;
  reporterId: string;
  assigneeId: string | null;
};

export type UpdateIncidentInput = {
  title?: string;
  description?: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  status?: IncidentStatus;
  priority?: IncidentPriority;
  categoryId?: string | null;
  assigneeId?: string | null;
};

export interface IncidentRepository {
  list(options?: ListIncidentsOptions): Promise<PaginatedResult<IncidentListItem>>;
  listByReporter(
    reporterId: string,
    options?: ListIncidentsOptions,
  ): Promise<PaginatedResult<IncidentListItem>>;
  findById(id: string): Promise<Incident | null>;
  create(input: CreateIncidentInput): Promise<Incident>;
  update(id: string, input: UpdateIncidentInput): Promise<Incident>;
  delete(id: string): Promise<void>;
}
