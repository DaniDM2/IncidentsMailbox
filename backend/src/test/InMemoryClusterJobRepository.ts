import type {
  ClusterJob,
  ClusterJobResult,
} from "../domain/entities/ClusterJob.js";
import type {
  ClusterJobRepository,
  CreateClusterJobInput,
  UpdateClusterJobInput,
} from "../domain/repositories/ClusterJobRepository.js";

export class InMemoryClusterJobRepository implements ClusterJobRepository {
  private jobs = new Map<string, ClusterJob>();
  private seq = 0;

  seed(job: ClusterJob): void {
    this.jobs.set(job.id, {
      ...job,
      incidentIds: [...job.incidentIds],
      result: job.result ? { ...job.result } : null,
    });
  }

  async create(input: CreateClusterJobInput): Promise<ClusterJob> {
    this.seq += 1;
    const job: ClusterJob = {
      id: `job-${this.seq}`,
      status: "PENDING",
      createdById: input.createdById,
      incidentIds: [...input.incidentIds],
      error: null,
      result: null,
      createdAt: new Date(),
      startedAt: null,
      completedAt: null,
    };
    this.jobs.set(job.id, job);
    return this.copy(job);
  }

  async findById(id: string): Promise<ClusterJob | null> {
    const job = this.jobs.get(id);
    return job ? this.copy(job) : null;
  }

  async hasActive(): Promise<boolean> {
    for (const job of this.jobs.values()) {
      if (job.status === "PENDING" || job.status === "RUNNING") {
        return true;
      }
    }
    return false;
  }

  async update(id: string, input: UpdateClusterJobInput): Promise<ClusterJob> {
    const existing = this.jobs.get(id);
    if (!existing) {
      throw new Error(`ClusterJob ${id} not found`);
    }
    const updated: ClusterJob = {
      ...existing,
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.error !== undefined ? { error: input.error } : {}),
      ...(input.result !== undefined
        ? { result: this.copyResult(input.result) }
        : {}),
      ...(input.startedAt !== undefined ? { startedAt: input.startedAt } : {}),
      ...(input.completedAt !== undefined
        ? { completedAt: input.completedAt }
        : {}),
    };
    this.jobs.set(id, updated);
    return this.copy(updated);
  }

  private copy(job: ClusterJob): ClusterJob {
    return {
      ...job,
      incidentIds: [...job.incidentIds],
      result: this.copyResult(job.result),
    };
  }

  private copyResult(
    result: ClusterJobResult | null | undefined,
  ): ClusterJobResult | null {
    return result ? { ...result } : null;
  }
}
