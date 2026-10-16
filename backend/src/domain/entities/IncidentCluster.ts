export type IncidentCluster = {
  id: string;
  summary: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type IncidentClusterMemberRef = {
  clusterId: string;
  incidentId: string;
};

export type ClusterMemberIncident = {
  id: string;
  title: string;
  address: string;
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
  createdAt: Date;
};

export type IncidentClusterWithMembers = IncidentCluster & {
  members: ClusterMemberIncident[];
};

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
  /** All member ids (including resolved/closed), for exclusive-membership checks. */
  memberIds: string[];
  earliestCreatedAt: string | null;
  latestCreatedAt: string | null;
  members: PublicClusterMember[];
  createdAt: string;
  updatedAt: string;
};

export function toPublicIncidentCluster(
  cluster: IncidentClusterWithMembers,
): PublicIncidentCluster {
  const openMembers = cluster.members.filter(
    (member) => member.status === "OPEN" || member.status === "IN_PROGRESS",
  );
  const dates = openMembers.map((member) => member.createdAt.getTime());
  const earliest =
    dates.length > 0 ? new Date(Math.min(...dates)).toISOString() : null;
  const latest =
    dates.length > 0 ? new Date(Math.max(...dates)).toISOString() : null;

  return {
    id: cluster.id,
    summary: cluster.summary,
    memberCount: openMembers.length,
    memberIds: cluster.members.map((member) => member.id),
    earliestCreatedAt: earliest,
    latestCreatedAt: latest,
    members: openMembers.map((member) => ({
      id: member.id,
      title: member.title,
      address: member.address,
      status: member.status,
      createdAt: member.createdAt.toISOString(),
    })),
    createdAt: cluster.createdAt.toISOString(),
    updatedAt: cluster.updatedAt.toISOString(),
  };
}
