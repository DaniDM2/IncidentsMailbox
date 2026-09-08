export type ClusterJobStatus =
  | "PENDING"
  | "RUNNING"
  | "COMPLETED"
  | "FAILED";

export type ClusterJobResult = {
  created: number;
  attached: number;
};

export type ClusterJob = {
  id: string;
  status: ClusterJobStatus;
  createdById: string;
  incidentIds: string[];
  error: string | null;
  result: ClusterJobResult | null;
  createdAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
};

export type PublicClusterJob = {
  id: string;
  status: ClusterJobStatus;
  createdById: string;
  incidentIds: string[];
  error: string | null;
  result: ClusterJobResult | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
};

export function toPublicClusterJob(job: ClusterJob): PublicClusterJob {
  return {
    id: job.id,
    status: job.status,
    createdById: job.createdById,
    incidentIds: [...job.incidentIds],
    error: job.error,
    result: job.result ? { ...job.result } : null,
    createdAt: job.createdAt.toISOString(),
    startedAt: job.startedAt?.toISOString() ?? null,
    completedAt: job.completedAt?.toISOString() ?? null,
  };
}
