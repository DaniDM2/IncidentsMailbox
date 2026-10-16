import type {
  IncidentCluster as PrismaIncidentCluster,
  Incident as PrismaIncident,
} from "@prisma/client";
import type {
  ClusterMemberIncident,
  IncidentCluster,
  IncidentClusterWithMembers,
} from "../../domain/entities/IncidentCluster.js";
import type {
  CreateClusterInput,
  IncidentClusterRepository,
  UpdateClusterInput,
} from "../../domain/repositories/IncidentClusterRepository.js";
import { prisma } from "./prisma.js";

type ClusterWithIncidents = PrismaIncidentCluster & {
  members: Array<{
    incident: PrismaIncident;
  }>;
};

function mapMember(incident: PrismaIncident): ClusterMemberIncident {
  return {
    id: incident.id,
    title: incident.title,
    address: incident.address,
    status: incident.status as ClusterMemberIncident["status"],
    createdAt: incident.createdAt,
  };
}

function mapCluster(row: PrismaIncidentCluster): IncidentCluster {
  return {
    id: row.id,
    summary: row.summary,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapClusterWithMembers(
  row: ClusterWithIncidents,
): IncidentClusterWithMembers {
  return {
    ...mapCluster(row),
    members: row.members.map((member) => mapMember(member.incident)),
  };
}

const memberInclude = {
  members: {
    include: { incident: true },
  },
} as const;

export class PrismaIncidentClusterRepository
  implements IncidentClusterRepository
{
  async listWithMembers(): Promise<IncidentClusterWithMembers[]> {
    const rows = await prisma.incidentCluster.findMany({
      include: memberInclude,
      orderBy: { createdAt: "desc" },
    });
    return rows.map(mapClusterWithMembers);
  }

  async findByIdWithMembers(
    id: string,
  ): Promise<IncidentClusterWithMembers | null> {
    const row = await prisma.incidentCluster.findUnique({
      where: { id },
      include: memberInclude,
    });
    return row ? mapClusterWithMembers(row) : null;
  }

  async findByIds(ids: string[]): Promise<IncidentCluster[]> {
    if (ids.length === 0) {
      return [];
    }
    const rows = await prisma.incidentCluster.findMany({
      where: { id: { in: ids } },
    });
    return rows.map(mapCluster);
  }

  async findClusterIdByIncidentId(incidentId: string): Promise<string | null> {
    const row = await prisma.incidentClusterMember.findUnique({
      where: { incidentId },
      select: { clusterId: true },
    });
    return row?.clusterId ?? null;
  }

  async create(input: CreateClusterInput): Promise<IncidentClusterWithMembers> {
    if (input.incidentIds.length > 0) {
      await prisma.incidentClusterMember.deleteMany({
        where: { incidentId: { in: input.incidentIds } },
      });
    }
    const row = await prisma.incidentCluster.create({
      data: {
        summary: input.summary,
        members: {
          create: input.incidentIds.map((incidentId) => ({ incidentId })),
        },
      },
      include: memberInclude,
    });
    return mapClusterWithMembers(row);
  }

  async update(id: string, input: UpdateClusterInput): Promise<IncidentCluster> {
    const row = await prisma.incidentCluster.update({
      where: { id },
      data: {
        ...(input.summary !== undefined ? { summary: input.summary } : {}),
      },
    });
    return mapCluster(row);
  }

  async delete(clusterId: string): Promise<void> {
    await prisma.incidentCluster.delete({
      where: { id: clusterId },
    });
  }

  async addMember(clusterId: string, incidentId: string): Promise<void> {
    await prisma.incidentClusterMember.deleteMany({
      where: { incidentId },
    });
    await prisma.incidentClusterMember.create({
      data: { clusterId, incidentId },
    });
  }

  async removeMember(clusterId: string, incidentId: string): Promise<void> {
    await prisma.incidentClusterMember.delete({
      where: {
        clusterId_incidentId: { clusterId, incidentId },
      },
    });
  }

  async hasMember(clusterId: string, incidentId: string): Promise<boolean> {
    const row = await prisma.incidentClusterMember.findUnique({
      where: {
        clusterId_incidentId: { clusterId, incidentId },
      },
    });
    return row !== null;
  }

  async listClusteredIncidentIds(): Promise<string[]> {
    const rows = await prisma.incidentClusterMember.findMany({
      select: { incidentId: true },
      distinct: ["incidentId"],
    });
    return rows.map((row) => row.incidentId);
  }

  async listClusterSummaries(): Promise<
    Array<{ id: string; summary: string | null; memberCount: number }>
  > {
    const rows = await prisma.incidentCluster.findMany({
      include: {
        _count: { select: { members: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return rows.map((row) => ({
      id: row.id,
      summary: row.summary,
      memberCount: row._count.members,
    }));
  }
}
