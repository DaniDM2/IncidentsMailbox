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
import { formatLlmFailureMessage } from "../llmErrors.js";
import type { ClusterJobRepository } from "../repositories/ClusterJobRepository.js";
import type { IncidentClusterRepository } from "../repositories/IncidentClusterRepository.js";
import type { IncidentRepository } from "../repositories/IncidentRepository.js";
import type { NotificationRepository } from "../repositories/NotificationRepository.js";
import type { UserRepository } from "../repositories/UserRepository.js";
import { hasElevatedPrivileges, type Role } from "../entities/User.js";
import {
  IncidentClusteringService,
  MAX_RECLUSTER_INCIDENTS,
  MIN_CLUSTER_SIZE,
  RECLUSTER_SUGGEST_COOLDOWN_MS,
  RECLUSTER_SUGGEST_THRESHOLD,
  type ClusteringCandidate,
} from "./IncidentClusteringService.js";

export type ClusterActor = {
  userId: string;
  role: Role;
};

const OPEN_STATUSES = new Set(["OPEN", "IN_PROGRESS"]);
const OVERLAP_MIN_SHARED = 3;
const OVERLAP_RATIO = 0.5;

function overlapsExistingCluster(
  proposedIds: string[],
  existingMemberIds: ReadonlySet<string>,
): boolean {
  let shared = 0;
  for (const id of proposedIds) {
    if (existingMemberIds.has(id)) {
      shared += 1;
    }
  }
  if (shared >= OVERLAP_MIN_SHARED) {
    return true;
  }
  return (
    proposedIds.length > 0 && shared / proposedIds.length >= OVERLAP_RATIO
  );
}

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
    private readonly users: UserRepository,
    private readonly notifications: NotificationRepository,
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

    const previousClusterId =
      await this.clusters.findClusterIdByIncidentId(incidentId);
    if (previousClusterId === clusterId) {
      // already a member — idempotent
    } else {
      if (previousClusterId) {
        await this.clusters.removeMember(previousClusterId, incidentId);
        const previous =
          await this.clusters.findByIdWithMembers(previousClusterId);
        if (previous && previous.members.length === 0) {
          await this.clusters.delete(previousClusterId);
        }
      }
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

  async onIncidentCreated(
    incident: Incident,
    actorUserId: string,
  ): Promise<void> {
    await this.tryAttachNewIncident(incident);
    await this.maybeSuggestRecluster(incident.id, actorUserId);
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
      const clusterId = clusterIds[0];
      if (!clusterId) {
        return;
      }

      if (!(await this.clusters.hasMember(clusterId, incident.id))) {
        await this.clusters.addMember(clusterId, incident.id);
      }

      const cluster = await this.clusters.findByIdWithMembers(clusterId);
      if (!cluster) {
        return;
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
    } catch {
      // best-effort: never fail incident creation
    }
  }

  async maybeSuggestRecluster(
    triggerIncidentId: string,
    actorUserId: string,
  ): Promise<void> {
    try {
      const candidates = await this.listUngroupedCandidates();
      if (candidates.length < RECLUSTER_SUGGEST_THRESHOLD) {
        return;
      }
      if (await this.jobs.hasActive()) {
        return;
      }
      const latest = await this.notifications.findLatestByType(
        "RECLUSTER_SUGGESTED",
      );
      if (
        latest &&
        Date.now() - latest.createdAt.getTime() < RECLUSTER_SUGGEST_COOLDOWN_MS
      ) {
        return;
      }

      const recipients = await this.users.listByRoles(["ADMIN", "TECH_LEAD"]);
      const message = `Hay ${candidates.length} incidencias sin agrupar. Considera lanzar el agrupado de clusters.`;
      for (const recipient of recipients) {
        if (recipient.id === actorUserId) {
          continue;
        }
        await this.notifications.create({
          userId: recipient.id,
          type: "RECLUSTER_SUGGESTED",
          incidentId: triggerIncidentId,
          message,
        });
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
      const existing = await this.clusters.listClusterSummaries();
      const { groups, attachments } = await this.clustering.proposeGroups(
        candidates,
        existing,
      );

      let created = 0;
      let attached = 0;
      const attachedIncidentIds = new Set<string>();

      for (const item of attachments) {
        const clusterId = item.clusterIds[0];
        if (!clusterId) {
          continue;
        }
        if (!(await this.clusters.hasMember(clusterId, item.incidentId))) {
          await this.clusters.addMember(clusterId, item.incidentId);
          attached += 1;
        }
        attachedIncidentIds.add(item.incidentId);
      }

      const existingClusters = await this.clusters.listWithMembers();
      const existingMemberSets = existingClusters.map(
        (cluster) => new Set(cluster.members.map((member) => member.id)),
      );
      const usedInNewGroups = new Set<string>();

      for (const group of groups) {
        const incidentIds = group.incidentIds.filter(
          (id) => !attachedIncidentIds.has(id) && !usedInNewGroups.has(id),
        );
        if (incidentIds.length < MIN_CLUSTER_SIZE) {
          continue;
        }
        if (
          existingMemberSets.some((memberIds) =>
            overlapsExistingCluster(incidentIds, memberIds),
          )
        ) {
          continue;
        }

        await this.clusters.create({
          summary: group.summary,
          incidentIds,
        });
        created += 1;
        existingMemberSets.push(new Set(incidentIds));
        for (const id of incidentIds) {
          usedInNewGroups.add(id);
        }
      }

      const result: ClusterJobResult = { created, attached };
      await this.jobs.update(jobId, {
        status: "COMPLETED",
        result,
        error: null,
        completedAt: new Date(),
      });
    } catch (error) {
      await this.jobs.update(jobId, {
        status: "FAILED",
        error: formatLlmFailureMessage(error),
        completedAt: new Date(),
      });
    }
  }

  private async resolveCandidates(
    incidentIds: string[],
  ): Promise<ClusteringCandidate[]> {
    if (incidentIds.length > 0) {
      const clustered = new Set(await this.clusters.listClusteredIncidentIds());
      const loaded = await this.loadCandidates(
        incidentIds.slice(0, MAX_RECLUSTER_INCIDENTS),
      );
      return loaded
        .filter((candidate) => !clustered.has(candidate.id))
        .slice(0, MAX_RECLUSTER_INCIDENTS);
    }

    return this.listUngroupedCandidates();
  }

  private async listUngroupedCandidates(): Promise<ClusteringCandidate[]> {
    const clustered = new Set(await this.clusters.listClusteredIncidentIds());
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
      if (!clustered.has(item.id)) {
        byId.set(item.id, toCandidate(item));
      }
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
