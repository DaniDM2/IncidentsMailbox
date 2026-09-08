import type { Incident } from "../entities/Incident.js";
import type { LlmService } from "./LlmService.js";

export const MIN_CLUSTER_SIZE = 5;
export const MAX_RECLUSTER_INCIDENTS = 100;

export type ClusteringCandidate = {
  id: string;
  title: string;
  description: string;
  address: string;
  createdAt: Date;
};

export type ProposedClusterGroup = {
  incidentIds: string[];
  summary: string;
};

export type ExistingClusterHint = {
  id: string;
  summary: string | null;
  memberCount: number;
};

export class IncidentClusteringService {
  constructor(private readonly llm: LlmService) {}

  isAvailable(): boolean {
    return this.llm.isAvailable();
  }

  async proposeGroups(
    candidates: ClusteringCandidate[],
  ): Promise<ProposedClusterGroup[]> {
    if (!this.llm.isAvailable() || candidates.length < MIN_CLUSTER_SIZE) {
      return [];
    }

    const catalog = candidates
      .slice(0, MAX_RECLUSTER_INCIDENTS)
      .map(
        (incident) =>
          `- id: ${incident.id} | title: ${incident.title} | address: ${incident.address} | createdAt: ${incident.createdAt.toISOString()} | description: ${incident.description}`,
      )
      .join("\n");

    try {
      const parsed = await this.llm.invokeStructured(
        [
          {
            role: "system",
            content: [
              "You group similar citizen incident reports for a municipal admin.",
              "Only form groups of at least 5 incidents that clearly describe the same issue (same place/theme).",
              "An incident may appear in more than one group if it genuinely fits.",
              'Reply with JSON: {"groups":[{"incidentIds":["..."],"summary":"..."}]}.',
              "summary must be a short Spanish paragraph covering: what happens, where, how many affected, and time range.",
              "Use only incident ids from the provided list. Omit groups smaller than 5.",
              "If nothing clusters, return {\"groups\":[]}.",
            ].join("\n"),
          },
          {
            role: "user",
            content: `Incidents:\n${catalog}`,
          },
        ],
        "incident_clustering",
      );

      return this.parseGroups(parsed, new Set(candidates.map((c) => c.id)));
    } catch {
      return [];
    }
  }

  async generateSummary(
    members: ClusteringCandidate[],
  ): Promise<string | null> {
    if (!this.llm.isAvailable() || members.length === 0) {
      return null;
    }

    const catalog = members
      .map(
        (incident) =>
          `- ${incident.title} | ${incident.address} | ${incident.createdAt.toISOString()} | ${incident.description}`,
      )
      .join("\n");

    try {
      const parsed = await this.llm.invokeStructured(
        [
          {
            role: "system",
            content: [
              "You write a short Spanish summary paragraph for a municipal admin about a group of related incident reports.",
              "Cover: what happens, where, how many affected, and time range.",
              'Reply with JSON: {"summary":"..."}.',
            ].join("\n"),
          },
          {
            role: "user",
            content: `Incidents (${members.length}):\n${catalog}`,
          },
        ],
        "cluster_summary",
      );

      return typeof parsed.summary === "string" && parsed.summary.trim()
        ? parsed.summary.trim()
        : null;
    } catch {
      return null;
    }
  }

  async suggestClustersForIncident(
    incident: Pick<
      Incident,
      "title" | "description" | "address" | "createdAt"
    >,
    existing: ExistingClusterHint[],
  ): Promise<string[]> {
    if (!this.llm.isAvailable() || existing.length === 0) {
      return [];
    }

    const catalog = existing
      .map(
        (cluster) =>
          `- id: ${cluster.id} | members: ${cluster.memberCount} | summary: ${cluster.summary ?? "(sin resumen)"}`,
      )
      .join("\n");

    try {
      const parsed = await this.llm.invokeStructured(
        [
          {
            role: "system",
            content: [
              "You decide which existing incident clusters a new report should join.",
              "Only select clusters that clearly match the same issue.",
              "An incident may join multiple clusters.",
              'Reply with JSON: {"clusterIds":["..."]}.',
              "Use only ids from the provided list. Return [] if none fit.",
            ].join("\n"),
          },
          {
            role: "user",
            content: [
              `New incident: Title: ${incident.title}`,
              `Description: ${incident.description}`,
              `Address: ${incident.address}`,
              `CreatedAt: ${incident.createdAt.toISOString()}`,
              `Existing clusters:\n${catalog}`,
            ].join("\n"),
          },
        ],
        "cluster_attachment",
      );

      const allowed = new Set(existing.map((cluster) => cluster.id));
      if (!Array.isArray(parsed.clusterIds)) {
        return [];
      }
      return parsed.clusterIds.filter(
        (id): id is string => typeof id === "string" && allowed.has(id),
      );
    } catch {
      return [];
    }
  }

  private parseGroups(
    parsed: Record<string, unknown>,
    allowedIds: Set<string>,
  ): ProposedClusterGroup[] {
    if (!Array.isArray(parsed.groups)) {
      return [];
    }

    const groups: ProposedClusterGroup[] = [];
    for (const group of parsed.groups) {
      if (
        typeof group !== "object" ||
        group === null ||
        !("incidentIds" in group) ||
        !("summary" in group)
      ) {
        continue;
      }
      const raw = group as { incidentIds: unknown; summary: unknown };
      if (!Array.isArray(raw.incidentIds) || typeof raw.summary !== "string") {
        continue;
      }
      const incidentIds = [
        ...new Set(
          raw.incidentIds.filter(
            (id): id is string => typeof id === "string" && allowedIds.has(id),
          ),
        ),
      ];
      if (incidentIds.length < MIN_CLUSTER_SIZE) {
        continue;
      }
      const summary = raw.summary.trim();
      if (!summary) {
        continue;
      }
      groups.push({ incidentIds, summary });
    }
    return groups;
  }
}
