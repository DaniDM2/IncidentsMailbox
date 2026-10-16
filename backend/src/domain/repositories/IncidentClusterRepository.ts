import type {
  IncidentCluster,
  IncidentClusterWithMembers,
} from "../entities/IncidentCluster.js";

export type CreateClusterInput = {
  summary: string | null;
  incidentIds: string[];
};

export type UpdateClusterInput = {
  summary?: string | null;
};

export interface IncidentClusterRepository {
  listWithMembers(): Promise<IncidentClusterWithMembers[]>;
  findByIdWithMembers(id: string): Promise<IncidentClusterWithMembers | null>;
  findByIds(ids: string[]): Promise<IncidentCluster[]>;
  findClusterIdByIncidentId(incidentId: string): Promise<string | null>;
  create(input: CreateClusterInput): Promise<IncidentClusterWithMembers>;
  update(id: string, input: UpdateClusterInput): Promise<IncidentCluster>;
  delete(clusterId: string): Promise<void>;
  addMember(clusterId: string, incidentId: string): Promise<void>;
  removeMember(clusterId: string, incidentId: string): Promise<void>;
  hasMember(clusterId: string, incidentId: string): Promise<boolean>;
  listClusteredIncidentIds(): Promise<string[]>;
  listClusterSummaries(): Promise<
    Array<{ id: string; summary: string | null; memberCount: number }>
  >;
}
