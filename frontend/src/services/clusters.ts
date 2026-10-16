import { apiBase } from "./apiBase";

export type PublicClusterMember = {
  id: string;
  title: string;
  address: string;
  status: string;
  createdAt: string;
};

export type PublicIncidentCluster = {
  id: string;
  summary: string | null;
  memberCount: number;
  memberIds: string[];
  earliestCreatedAt: string | null;
  latestCreatedAt: string | null;
  members: PublicClusterMember[];
  createdAt: string;
  updatedAt: string;
};

export type ClusterJobStatus =
  | "PENDING"
  | "RUNNING"
  | "COMPLETED"
  | "FAILED";

export type PublicClusterJob = {
  id: string;
  status: ClusterJobStatus;
  createdById: string;
  incidentIds: string[];
  error: string | null;
  result: { created: number; attached: number } | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
};

async function parseError(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as {
    error?: string;
  } | null;
  return body?.error ?? `Request failed (${response.status})`;
}

export async function listClusters(): Promise<PublicIncidentCluster[]> {
  const response = await fetch(`${apiBase}/clusters`, {
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  const body = (await response.json()) as { items: PublicIncidentCluster[] };
  return body.items;
}

export async function reclusterIncidents(
  incidentIds?: string[],
): Promise<PublicClusterJob> {
  const response = await fetch(`${apiBase}/clusters/recluster`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(
      incidentIds && incidentIds.length > 0 ? { incidentIds } : {},
    ),
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return (await response.json()) as PublicClusterJob;
}

export async function getClusterJob(jobId: string): Promise<PublicClusterJob> {
  const response = await fetch(`${apiBase}/clusters/jobs/${jobId}`, {
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return (await response.json()) as PublicClusterJob;
}

export async function addClusterMember(
  clusterId: string,
  incidentId: string,
): Promise<PublicIncidentCluster> {
  const response = await fetch(`${apiBase}/clusters/${clusterId}/members`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ incidentId }),
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return (await response.json()) as PublicIncidentCluster;
}

export async function removeClusterMember(
  clusterId: string,
  incidentId: string,
): Promise<PublicIncidentCluster> {
  const response = await fetch(
    `${apiBase}/clusters/${clusterId}/members/${incidentId}`,
    {
      method: "DELETE",
      credentials: "include",
    },
  );
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return (await response.json()) as PublicIncidentCluster;
}

export async function pollClusterJob(
  jobId: string,
  options: { intervalMs?: number; maxAttempts?: number } = {},
): Promise<PublicClusterJob> {
  const intervalMs = options.intervalMs ?? 1000;
  const maxAttempts = options.maxAttempts ?? 60;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const job = await getClusterJob(jobId);
    if (job.status === "COMPLETED" || job.status === "FAILED") {
      return job;
    }
    await new Promise((resolve) => {
      window.setTimeout(resolve, intervalMs);
    });
  }

  throw new Error("El reagrupado está tardando demasiado");
}
