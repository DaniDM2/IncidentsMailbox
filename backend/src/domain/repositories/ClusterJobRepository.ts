import type {
  ClusterJob,
  ClusterJobResult,
  ClusterJobStatus,
} from "../entities/ClusterJob.js";

export type CreateClusterJobInput = {
  createdById: string;
  incidentIds: string[];
};

export type UpdateClusterJobInput = {
  status?: ClusterJobStatus;
  error?: string | null;
  result?: ClusterJobResult | null;
  startedAt?: Date | null;
  completedAt?: Date | null;
};

export interface ClusterJobRepository {
  create(input: CreateClusterJobInput): Promise<ClusterJob>;
  findById(id: string): Promise<ClusterJob | null>;
  update(id: string, input: UpdateClusterJobInput): Promise<ClusterJob>;
  hasActive(): Promise<boolean>;
}
