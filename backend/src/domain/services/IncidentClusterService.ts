import type { Incident } from "../entities/Incident.js";
import {
  toPublicClusterJob,
  type ClusterJobResult,
  type PublicClusterJob,
} from "../entities/ClusterJob.js";
import {
  toPublicIncidentCluster,
  type PublicIncidentCluster,
} from "../entities/IncidentCluster.js";
import {
  ForbiddenError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from "../errors.js";
import type { ClusterJobRepository } from "../repositories/ClusterJobRepository.js";
import type { IncidentClusterRepository } from "../repositories/IncidentClusterRepository.js";
import type { IncidentRepository } from "../repositories/IncidentRepository.js";
import { hasElevatedPrivileges, type Role } from "../entities/User.js";
import {
  IncidentClusteringService,
  MAX_RECLUSTER_INCIDENTS,
  MIN_CLUSTER_SIZE,
  type ClusteringCandidate,
} from "./IncidentClusteringService.js";

export type ClusterActor = {
  userId: string;
  role: Role;
};

const OPEN_STATUSES = new Set(["OPEN", "IN_PROGRESS"]);

function toCandidate(incident: Incident): ClusteringCandidate {
  return {
    id: incident.id,
    title: incident.title,
    description: incident.description,
    address: incident.address,
    createdAt: incident.createdAt,
  };
}

function isOpenIncident(incident: Incident): boolean {
  return OPEN_STATUSES.has(incident.status);
}

export class IncidentClusterService {
  constructor(
    private readonly clusters: IncidentClusterRepository,
    private readonly jobs: ClusterJobRepository,
    private readonly incidents: IncidentRepository,
    private readonly clustering: IncidentClusteringService,
    private readonly runAsync: (work: () => Promise<void>) => void = (work) => {
      void work();
    },
  ) {}

  async list(actor: ClusterActor): Promise<PublicIncidentCluster[]> {
    this.assertAdmin(actor);
    const rows = await this.clusters.listWithMembers();
    return rows.map(toPublicIncidentCluster);
  }

  async getJob(actor: ClusterActor, jobId: string): Promise<PublicClusterJob> {
    this.assertAdmin(actor);
    const job = await this.jobs.findById(jobId);
    if (!job) {
      throw new NotFoundError("Cluster job not found");
    }
    return toPublicClusterJob(job);
  }

  async enqueueRecluster(
    actor: ClusterActor,
    incidentIds?: string[],
  ): Promise<PublicClusterJob> {
    this.assertAdmin(actor);

    if (!this.clustering.isAvailable()) {
      throw new ServiceUnavailableError("LLM is not configured");
    }

    if (incidentIds !== undefined) {
      if (!Array.isArray(incidentIds) || incidentIds.length === 0) {
        throw new ValidationError("incidentIds must be a non-empty array");
      }
      if (incidentIds.some((id) => typeof id !== "string" || !id.trim())) {
        throw new ValidationError("incidentIds must be non-empty strings");
      }
    }

    const job = await this.jobs.create({
      createdById: actor.userId,
      incidentIds: incidentIds ?? [],
    });

    this.runAsync(async () => {
      await this.runReclusterJob(job.id);
    });

    return toPublicClusterJob(job);
  }

  async addMember(
    actor: ClusterActor,
    clusterId: string,
    incidentId: string,
  ): Promise<PublicIncidentCluster> {
    this.assertAdmin(actor);

    const cluster = await this.clusters.findByIdWithMembers(clusterId);
    if (!cluster) {
      throw new NotFoundError("Cluster not found");
    }

    const incident = await this.incidents.findById(incidentId);
    if (!incident || !isOpenIncident(incident)) {
      throw new ValidationError(
        "Only OPEN or IN_PROGRESS incidents can join a cluster",
      );
    }

    if (!(await this.clusters.hasMember(clusterId, incidentId))) {
      await this.clusters.addMember(clusterId, incidentId);
    }

    const updated = await this.clusters.findByIdWithMembers(clusterId);
    if (!updated) {
      throw new NotFoundError("Cluster not found");
    }

    const openMembers = updated.members.filter(
      (member) =>
        member.status === "OPEN" || member.status === "IN_PROGRESS",
    );
    if (openMembers.length >= MIN_CLUSTER_SIZE) {
      const candidates = await this.loadCandidates(
        openMembers.map((member) => member.id),
      );
      const summary = await this.clustering.generateSummary(candidates);
      if (summary) {
        await this.clusters.update(clusterId, { summary });
      }
    }

    const finalCluster = await this.clusters.findByIdWithMembers(clusterId);
    if (!finalCluster) {
      throw new NotFoundError("Cluster not found");
    }
    return toPublicIncidentCluster(finalCluster);
  }

  async removeMember(
    actor: ClusterActor,
    clusterId: string,
    incidentId: string,
  ): Promise<PublicIncidentCluster> {
    this.assertAdmin(actor);

    const cluster = await this.clusters.findByIdWithMembers(clusterId);
    if (!cluster) {
      throw new NotFoundError("Cluster not found");
    }

    if (await this.clusters.hasMember(clusterId, incidentId)) {
      await this.clusters.removeMember(clusterId, incidentId);
    }

    const updated = await this.clusters.findByIdWithMembers(clusterId);
    if (!updated) {
      throw new NotFoundError("Cluster not found");
    }
    return toPublicIncidentCluster(updated);
  }

  async tryAttachNewIncident(incident: Incident): Promise<void> {
    if (!isOpenIncident(incident) || !this.clustering.isAvailable()) {
      return;
    }

    try {
      const existing = await this.clusters.listClusterSummaries();
      if (existing.length === 0) {
        return;
      }

      const clusterIds = await this.clustering.suggestClustersForIncident(
        incident,
        existing,
      );

      for (const clusterId of clusterIds) {
        if (!(await this.clusters.hasMember(clusterId, incident.id))) {
          await this.clusters.addMember(clusterId, incident.id);
        }

        const cluster = await this.clusters.findByIdWithMembers(clusterId);
        if (!cluster) {
          continue;
        }
        const openMembers = cluster.members.filter(
          (member) =>
            member.status === "OPEN" || member.status === "IN_PROGRESS",
        );
        if (openMembers.length >= MIN_CLUSTER_SIZE && !cluster.summary) {
          const candidates = await this.loadCandidates(
            openMembers.map((member) => member.id),
          );
          const summary = await this.clustering.generateSummary(candidates);
          if (summary) {
            await this.clusters.update(clusterId, { summary });
          }
        }
      }
    } catch {
      // best-effort: never fail incident creation
    }
  }

  async runReclusterJob(jobId: string): Promise<void> {
    const job = await this.jobs.findById(jobId);
    if (!job) {
      return;
    }

    await this.jobs.update(jobId, {
      status: "RUNNING",
      startedAt: new Date(),
    });

    try {
      if (!this.clustering.isAvailable()) {
        throw new ServiceUnavailableError("LLM is not configured");
      }

      const candidates = await this.resolveCandidates(job.incidentIds);
      const groups = await this.clustering.proposeGroups(candidates);

      let created = 0;
      let attached = 0;

      for (const group of groups) {
        await this.clusters.create({
          summary: group.summary,
          incidentIds: group.incidentIds,
        });
        created += 1;
        attached += group.incidentIds.length;
      }

      const result: ClusterJobResult = { created, attached };
      await this.jobs.update(jobId, {
        status: "COMPLETED",
        result,
        error: null,
        completedAt: new Date(),
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Recluster failed";
      await this.jobs.update(jobId, {
        status: "FAILED",
        error: message,
        completedAt: new Date(),
      });
    }
  }

  private async resolveCandidates(
    incidentIds: string[],
  ): Promise<ClusteringCandidate[]> {
    if (incidentIds.length > 0) {
      return this.loadCandidates(incidentIds.slice(0, MAX_RECLUSTER_INCIDENTS));
    }

    const open = await this.incidents.list({
      status: "OPEN",
      page: 1,
      pageSize: MAX_RECLUSTER_INCIDENTS,
      sortBy: "createdAt",
      sortDir: "desc",
    });
    const inProgress = await this.incidents.list({
      status: "IN_PROGRESS",
      page: 1,
      pageSize: MAX_RECLUSTER_INCIDENTS,
      sortBy: "createdAt",
      sortDir: "desc",
    });

    const byId = new Map<string, ClusteringCandidate>();
    for (const item of [...open.items, ...inProgress.items]) {
      byId.set(item.id, toCandidate(item));
    }
    return [...byId.values()].slice(0, MAX_RECLUSTER_INCIDENTS);
  }

  private async loadCandidates(
    incidentIds: string[],
  ): Promise<ClusteringCandidate[]> {
    const candidates: ClusteringCandidate[] = [];
    for (const id of incidentIds) {
      const incident = await this.incidents.findById(id);
      if (incident && isOpenIncident(incident)) {
        candidates.push(toCandidate(incident));
      }
    }
    return candidates;
  }

  private assertAdmin(actor: ClusterActor): void {
    if (!hasElevatedPrivileges(actor.role)) {
      throw new ForbiddenError("Only admins can manage incident clusters");
    }
  }
}
