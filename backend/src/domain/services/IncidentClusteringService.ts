import type { Incident } from "../entities/Incident.js";
import type { LlmService } from "./LlmService.js";

export const MIN_CLUSTER_SIZE = 5;
export const MAX_RECLUSTER_INCIDENTS = 100;
export const MAX_DESCRIPTION_CHARS = 200;
export const RECLUSTER_SUGGEST_THRESHOLD = 10;
export const RECLUSTER_SUGGEST_COOLDOWN_MS = 24 * 60 * 60 * 1000;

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

export type ProposedClusterAttachment = {
  incidentId: string;
  clusterIds: string[];
};

export type ProposeGroupsResult = {
  groups: ProposedClusterGroup[];
  attachments: ProposedClusterAttachment[];
};

export type ExistingClusterHint = {
  id: string;
  summary: string | null;
  memberCount: number;
};

export function truncateDescription(
  description: string,
  maxChars = MAX_DESCRIPTION_CHARS,
): string {
  if (description.length <= maxChars) {
    return description;
  }
  return `${description.slice(0, maxChars)}…`;
}

export function formatCandidateLine(
  incident: Pick<
    ClusteringCandidate,
    "id" | "title" | "description" | "address" | "createdAt"
  >,
): string {
  const date = incident.createdAt.toISOString().slice(0, 10);
  return `- ${incident.id} | ${incident.title} | ${incident.address} | ${date} | ${truncateDescription(incident.description)}`;
}

export class IncidentClusteringService {
  constructor(private readonly llm: LlmService) {}

  isAvailable(): boolean {
    return this.llm.isAvailable();
  }

  async proposeGroups(
    candidates: ClusteringCandidate[],
    existing: ExistingClusterHint[] = [],
  ): Promise<ProposeGroupsResult> {
    const empty: ProposeGroupsResult = { groups: [], attachments: [] };

    if (!this.llm.isAvailable() || candidates.length === 0) {
      return empty;
    }

    const canAttach = existing.length > 0;
    const canGroup = candidates.length >= MIN_CLUSTER_SIZE;
    if (!canAttach && !canGroup) {
      return empty;
    }

    const catalog = candidates
      .slice(0, MAX_RECLUSTER_INCIDENTS)
      .map(formatCandidateLine)
      .join("\n");

    const existingCatalog = existing
      .map(
        (cluster) =>
          `- id: ${cluster.id} | members: ${cluster.memberCount} | summary: ${cluster.summary ?? "(sin resumen)"}`,
      )
      .join("\n");

    const systemLines = [
      "You group similar citizen incident reports for a municipal admin.",
      "Find EVERY distinct theme/place with at least 5 matching ungrouped incidents; return multiple groups when several themes exist.",
      "Do not stop after the first group.",
      "Each incident may appear in at most one group or attachment (exclusive membership).",
      "Reply with a single JSON object only. No markdown fences, no commentary.",
      "Exact shape:",
      '{"attachments":[],"groups":[{"incidentIds":["seed-1","seed-2","seed-3","seed-4","seed-5"],"summary":"Breve párrafo en español"}]}',
      "summary must be a short Spanish paragraph covering: what happens, where, how many affected, and time range. (max ~25 words)",
      "incidentIds must be a flat array of id strings copied exactly from the ungrouped list (never objects, never invented ids).",
      "Omit groups smaller than 5.",
    ];

    if (existing.length > 0) {
      systemLines.push(
        "You also receive existing clusters (id + summary).",
        "If an ungrouped incident clearly matches an existing cluster summary, add it under attachments instead of inventing a duplicate theme.",
        "An incident may join at most one existing cluster.",
        'attachments shape: [{"incidentId":"seed-1","clusterIds":["cluster-id"]}]',
        "Use only cluster ids from the existing list; put a single id in clusterIds.",
        "Do not create a new group that duplicates an existing cluster theme already covered by a summary.",
      );
    } else {
      systemLines.push(
        "There are no existing clusters yet: leave attachments as [] and focus on creating groups.",
      );
    }

    systemLines.push(
      'If truly nothing clusters, return {"attachments":[],"groups":[]}.',
    );

    const parsed = await this.llm.invokeStructured(
      [
        {
          role: "system",
          content: systemLines.join("\n"),
        },
        {
          role: "user",
          content: [
            `Ungrouped incidents:\n${catalog}`,
            existingCatalog
              ? `Existing clusters:\n${existingCatalog}`
              : "Existing clusters: (none)",
          ].join("\n\n"),
        },
      ],
      "incident_clustering",
    );

    const normalized = normalizeClusteringPayload(parsed);
    const allowedIncidentIds = new Set(candidates.map((c) => c.id));
    const allowedClusterIds = new Set(existing.map((c) => c.id));

    return {
      attachments: this.parseAttachments(
        normalized,
        allowedIncidentIds,
        allowedClusterIds,
      ),
      groups: this.parseGroups(normalized, allowedIncidentIds),
    };
  }

  async generateSummary(
    members: ClusteringCandidate[],
  ): Promise<string | null> {
    if (!this.llm.isAvailable() || members.length === 0) {
      return null;
    }

    const catalog = members
      .map((incident) => {
        const date = incident.createdAt.toISOString().slice(0, 10);
        return `- ${incident.title} | ${incident.address} | ${date} | ${truncateDescription(incident.description)}`;
      })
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

    const date = incident.createdAt.toISOString().slice(0, 10);

    try {
      const parsed = await this.llm.invokeStructured(
        [
          {
            role: "system",
            content: [
              "You decide which existing incident cluster a new report should join.",
              "Only select a cluster that clearly matches the same issue.",
              "An incident may join at most one cluster.",
              'Reply with JSON: {"clusterIds":["..."]} with zero or one id.',
              "Use only ids from the provided list. Return [] if none fit.",
            ].join("\n"),
          },
          {
            role: "user",
            content: [
              `New incident: Title: ${incident.title}`,
              `Description: ${truncateDescription(incident.description)}`,
              `Address: ${incident.address}`,
              `CreatedAt: ${date}`,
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
      const first = parsed.clusterIds.find(
        (id): id is string => typeof id === "string" && allowed.has(id),
      );
      return first ? [first] : [];
    } catch {
      return [];
    }
  }

  private parseAttachments(
    parsed: Record<string, unknown>,
    allowedIncidentIds: Set<string>,
    allowedClusterIds: Set<string>,
  ): ProposedClusterAttachment[] {
    if (!Array.isArray(parsed.attachments)) {
      return [];
    }

    const attachments: ProposedClusterAttachment[] = [];
    for (const item of parsed.attachments) {
      if (typeof item !== "object" || item === null) {
        continue;
      }
      const raw = item as { incidentId?: unknown; clusterIds?: unknown };
      if (
        typeof raw.incidentId !== "string" ||
        !allowedIncidentIds.has(raw.incidentId) ||
        !Array.isArray(raw.clusterIds)
      ) {
        continue;
      }
      const firstClusterId = raw.clusterIds.find(
        (id): id is string =>
          typeof id === "string" && allowedClusterIds.has(id),
      );
      if (!firstClusterId) {
        continue;
      }
      attachments.push({
        incidentId: raw.incidentId,
        clusterIds: [firstClusterId],
      });
    }
    return attachments;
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

function extractIncidentId(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }
  if (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof (value as { id: unknown }).id === "string"
  ) {
    const id = (value as { id: string }).id.trim();
    return id || null;
  }
  return null;
}

export function normalizeClusteringPayload(
  parsed: Record<string, unknown>,
): Record<string, unknown> {
  const attachments = Array.isArray(parsed.attachments)
    ? parsed.attachments
    : [];

  if (!Array.isArray(parsed.groups)) {
    return { ...parsed, attachments };
  }

  const groups = parsed.groups.map((group) => {
    if (typeof group !== "object" || group === null) {
      return group;
    }
    const raw = group as Record<string, unknown>;

    let incidentIds: unknown = raw.incidentIds;
    if (!Array.isArray(incidentIds) && Array.isArray(raw.incidents)) {
      incidentIds = raw.incidents
        .map(extractIncidentId)
        .filter((id): id is string => id !== null);
    } else if (Array.isArray(incidentIds)) {
      incidentIds = incidentIds
        .map(extractIncidentId)
        .filter((id): id is string => id !== null);
    }

    let summary: unknown = raw.summary;
    if (typeof summary !== "string" || !summary.trim()) {
      if (typeof raw.name === "string" && raw.name.trim()) {
        summary = raw.name.trim();
      } else if (typeof raw.title === "string" && raw.title.trim()) {
        summary = raw.title.trim();
      }
    }

    return { incidentIds, summary };
  });

  return { ...parsed, attachments, groups };
}
