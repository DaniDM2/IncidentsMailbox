import type {
  ClusterMemberIncident,
  IncidentCluster,
  IncidentClusterWithMembers,
} from "../domain/entities/IncidentCluster.js";
import type {
  CreateClusterInput,
  IncidentClusterRepository,
  UpdateClusterInput,
} from "../domain/repositories/IncidentClusterRepository.js";

export class InMemoryIncidentClusterRepository
  implements IncidentClusterRepository
{
  private clusters = new Map<string, IncidentCluster>();
  private members = new Map<string, Set<string>>();
  private incidents = new Map<string, ClusterMemberIncident>();
  private seq = 0;

  seedIncident(incident: ClusterMemberIncident): void {
    this.incidents.set(incident.id, { ...incident });
  }

  seedCluster(cluster: IncidentCluster, incidentIds: string[] = []): void {
    this.clusters.set(cluster.id, { ...cluster });
    this.members.set(cluster.id, new Set(incidentIds));
  }

  async listWithMembers(): Promise<IncidentClusterWithMembers[]> {
    return [...this.clusters.values()]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((cluster) => this.withMembers(cluster));
  }

  async findByIdWithMembers(
    id: string,
  ): Promise<IncidentClusterWithMembers | null> {
    const cluster = this.clusters.get(id);
    return cluster ? this.withMembers(cluster) : null;
  }

  async findByIds(ids: string[]): Promise<IncidentCluster[]> {
    return ids
      .map((id) => this.clusters.get(id))
      .filter((cluster): cluster is IncidentCluster => Boolean(cluster))
      .map((cluster) => ({ ...cluster }));
  }

  async findClusterIdByIncidentId(incidentId: string): Promise<string | null> {
    for (const [clusterId, memberIds] of this.members) {
      if (memberIds.has(incidentId)) {
        return clusterId;
      }
    }
    return null;
  }

  async create(input: CreateClusterInput): Promise<IncidentClusterWithMembers> {
    this.seq += 1;
    const now = new Date();
    const cluster: IncidentCluster = {
      id: `cluster-${this.seq}`,
      summary: input.summary,
      createdAt: now,
      updatedAt: now,
    };
    this.clusters.set(cluster.id, cluster);
    for (const incidentId of input.incidentIds) {
      await this.removeFromAnyCluster(incidentId);
    }
    this.members.set(cluster.id, new Set(input.incidentIds));
    return this.withMembers(cluster);
  }

  async update(id: string, input: UpdateClusterInput): Promise<IncidentCluster> {
    const existing = this.clusters.get(id);
    if (!existing) {
      throw new Error(`Cluster ${id} not found`);
    }
    const updated: IncidentCluster = {
      ...existing,
      ...(input.summary !== undefined ? { summary: input.summary } : {}),
      updatedAt: new Date(),
    };
    this.clusters.set(id, updated);
    return { ...updated };
  }

  async delete(clusterId: string): Promise<void> {
    this.clusters.delete(clusterId);
    this.members.delete(clusterId);
  }

  async addMember(clusterId: string, incidentId: string): Promise<void> {
    const set = this.members.get(clusterId);
    if (!set) {
      throw new Error(`Cluster ${clusterId} not found`);
    }
    await this.removeFromAnyCluster(incidentId);
    set.add(incidentId);
    const cluster = this.clusters.get(clusterId);
    if (cluster) {
      this.clusters.set(clusterId, { ...cluster, updatedAt: new Date() });
    }
  }

  async removeMember(clusterId: string, incidentId: string): Promise<void> {
    const set = this.members.get(clusterId);
    if (!set) {
      throw new Error(`Cluster ${clusterId} not found`);
    }
    set.delete(incidentId);
    const cluster = this.clusters.get(clusterId);
    if (cluster) {
      this.clusters.set(clusterId, { ...cluster, updatedAt: new Date() });
    }
  }

  async hasMember(clusterId: string, incidentId: string): Promise<boolean> {
    return this.members.get(clusterId)?.has(incidentId) ?? false;
  }

  async listClusteredIncidentIds(): Promise<string[]> {
    const ids = new Set<string>();
    for (const memberIds of this.members.values()) {
      for (const id of memberIds) {
        ids.add(id);
      }
    }
    return [...ids];
  }

  async listClusterSummaries(): Promise<
    Array<{ id: string; summary: string | null; memberCount: number }>
  > {
    return [...this.clusters.values()].map((cluster) => ({
      id: cluster.id,
      summary: cluster.summary,
      memberCount: this.members.get(cluster.id)?.size ?? 0,
    }));
  }

  private async removeFromAnyCluster(incidentId: string): Promise<void> {
    const existingClusterId = await this.findClusterIdByIncidentId(incidentId);
    if (existingClusterId) {
      this.members.get(existingClusterId)?.delete(incidentId);
    }
  }

  private withMembers(cluster: IncidentCluster): IncidentClusterWithMembers {
    const ids = [...(this.members.get(cluster.id) ?? [])];
    return {
      ...cluster,
      members: ids
        .map((id) => this.incidents.get(id))
        .filter((incident): incident is ClusterMemberIncident =>
          Boolean(incident),
        )
        .map((incident) => ({ ...incident })),
    };
  }
}
