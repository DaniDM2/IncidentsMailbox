import type { Incident, IncidentStatus } from "../domain/entities/Incident.js";
import type {
  CreateIncidentInput,
  IncidentRepository,
  ListIncidentsOptions,
  UpdateIncidentInput,
} from "../domain/repositories/IncidentRepository.js";

export class InMemoryIncidentRepository implements IncidentRepository {
  private incidents = new Map<string, Incident>();
  private seq = 0;

  seed(incident: Incident): void {
    this.incidents.set(incident.id, { ...incident });
  }

  async list(options?: ListIncidentsOptions): Promise<Incident[]> {
    return [...this.incidents.values()]
      .filter((incident) => this.matchesCategory(incident, options))
      .map((incident) => ({ ...incident }))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async listByReporter(
    reporterId: string,
    options?: ListIncidentsOptions,
  ): Promise<Incident[]> {
    return [...this.incidents.values()]
      .filter(
        (incident) =>
          incident.reporterId === reporterId &&
          this.matchesCategory(incident, options),
      )
      .map((incident) => ({ ...incident }))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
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

  private matchesCategory(
    incident: Incident,
    options?: ListIncidentsOptions,
  ): boolean {
    if (!options?.categoryId) return true;
    return incident.categoryId === options.categoryId;
  }
}
