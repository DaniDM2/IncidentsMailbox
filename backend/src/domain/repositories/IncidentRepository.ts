import type { Incident, IncidentStatus } from "../entities/Incident.js";

export type ListIncidentsOptions = {
  categoryId?: string;
};

export type CreateIncidentInput = {
  title: string;
  description: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  status: IncidentStatus;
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
  categoryId?: string | null;
  assigneeId?: string | null;
};

export interface IncidentRepository {
  list(options?: ListIncidentsOptions): Promise<Incident[]>;
  listByReporter(
    reporterId: string,
    options?: ListIncidentsOptions,
  ): Promise<Incident[]>;
  findById(id: string): Promise<Incident | null>;
  create(input: CreateIncidentInput): Promise<Incident>;
  update(id: string, input: UpdateIncidentInput): Promise<Incident>;
  delete(id: string): Promise<void>;
}
