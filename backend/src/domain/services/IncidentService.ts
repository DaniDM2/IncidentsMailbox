import { randomUUID } from "node:crypto";
import {
  isIncidentReturnTransition,
  toPublicIncident,
  type IncidentPriority,
  type IncidentStatus,
  type PublicIncident,
} from "../entities/Incident.js";
import {
  toPublicIncidentAttachment,
  type PublicIncidentAttachment,
} from "../entities/IncidentAttachment.js";
import {
  ForbiddenError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from "../errors.js";
import { isWithinMirandaBounds } from "../mirandaBounds.js";
import {
  hasElevatedPrivileges,
  isAssignableStaff,
  isStaff,
  toPublicUser,
  type PublicUser,
  type Role,
} from "../entities/User.js";
import type { IncidentAttachmentRepository } from "../repositories/IncidentAttachmentRepository.js";
import type { IncidentCategoryRepository } from "../repositories/IncidentCategoryRepository.js";
import type { IncidentCommentRepository } from "../repositories/IncidentCommentRepository.js";
import type {
  IncidentRepository,
  IncidentListItem,
  ListIncidentsOptions,
} from "../repositories/IncidentRepository.js";
import type { PaginatedResult } from "../repositories/Pagination.js";
import type { IncidentClusterRepository } from "../repositories/IncidentClusterRepository.js";
import type { NotificationRepository } from "../repositories/NotificationRepository.js";
import type { UserRepository } from "../repositories/UserRepository.js";
import type { FileStorage } from "./FileStorage.js";
import { IncidentClassificationService } from "./IncidentClassificationService.js";
import type { IncidentClusterService } from "./IncidentClusterService.js";

const STATUSES: readonly IncidentStatus[] = [
  "OPEN",
  "IN_PROGRESS",
  "RESOLVED",
  "CLOSED",
];

const PRIORITIES: readonly IncidentPriority[] = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
];

const DEFAULT_PRIORITY: IncidentPriority = "MEDIUM";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const MAX_RETURN_COMMENT_LENGTH = 1000;

export type Actor = {
  userId: string;
  role: Role;
};

export type CreateIncidentData = {
  title: string;
  description: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  categoryId?: string | null;
  priority?: IncidentPriority;
  reporterId?: string;
  assigneeId?: string | null;
};

export type UpdateIncidentData = {
  title?: string;
  description?: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  status?: IncidentStatus;
  priority?: IncidentPriority;
  categoryId?: string | null;
  assigneeId?: string | null;
  /** Required when closing an incident that belongs to a cluster. */
  closeCluster?: boolean;
  /** Required when returning an assigned incident (see isIncidentReturnTransition). */
  returnComment?: string;
};

export type UploadAttachmentData = {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  content: Buffer;
};

export type AttachmentContent = {
  fileName: string;
  mimeType: string;
  content: Buffer;
};

function assertStatus(status: string): asserts status is IncidentStatus {
  if (!STATUSES.includes(status as IncidentStatus)) {
    throw new ValidationError("Invalid status");
  }
}

function assertPriority(priority: string): asserts priority is IncidentPriority {
  if (!PRIORITIES.includes(priority as IncidentPriority)) {
    throw new ValidationError("Invalid priority");
  }
}

function validateCoordinates(
  latitude: number | null | undefined,
  longitude: number | null | undefined,
): { latitude: number | null; longitude: number | null } {
  const hasLat = latitude !== undefined && latitude !== null;
  const hasLng = longitude !== undefined && longitude !== null;
  if (hasLat !== hasLng) {
    throw new ValidationError("Latitude and longitude must both be provided");
  }
  if (!hasLat || !hasLng) {
    return { latitude: null, longitude: null };
  }

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new ValidationError("Latitude and longitude must be finite numbers");
  }
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    throw new ValidationError("Latitude or longitude out of valid geographic range");
  }
  if (!isWithinMirandaBounds(latitude, longitude)) {
    throw new ValidationError(
      "Coordinates must be within Miranda de Ebro bounds",
    );
  }

  return {
    latitude,
    longitude,
  };
}

export class IncidentService {
  constructor(
    private readonly incidents: IncidentRepository,
    private readonly attachments: IncidentAttachmentRepository,
    private readonly users: UserRepository,
    private readonly files: FileStorage,
    private readonly notifications: NotificationRepository,
    private readonly categories: IncidentCategoryRepository,
    private readonly classification: IncidentClassificationService,
    private readonly clusters: IncidentClusterService | null = null,
    private readonly clusterRepository: IncidentClusterRepository | null = null,
    private readonly comments: IncidentCommentRepository | null = null,
  ) {}

  async create(actor: Actor, data: CreateIncidentData): Promise<PublicIncident> {
    if (actor.role === "TECHNICIAN") {
      throw new ForbiddenError("Technicians cannot create incidents");
    }

    const title = data.title.trim();
    const description = data.description.trim();
    const address = data.address.trim();
    if (!title || !description || !address) {
      throw new ValidationError("Title, description and address are required");
    }

    const coordinates = validateCoordinates(data.latitude, data.longitude);

    let reporterId = actor.userId;
    if (hasElevatedPrivileges(actor.role) && data.reporterId) {
      reporterId = data.reporterId;
    }

    const reporter = await this.users.findById(reporterId);
    if (!reporter) {
      throw new NotFoundError("Reporter not found");
    }

    let assigneeId: string | null = null;
    if (hasElevatedPrivileges(actor.role) && data.assigneeId) {
      assigneeId = data.assigneeId;
      await this.assertValidAssignee(assigneeId);
    }

    const adminSetsCategory =
      data.categoryId !== undefined && data.categoryId !== null;
    const adminSetsPriority = data.priority !== undefined;

    if (adminSetsCategory || adminSetsPriority) {
      if (!hasElevatedPrivileges(actor.role)) {
        throw new ForbiddenError(
          adminSetsCategory
            ? "Only admins can set category on create"
            : "Only admins can set priority on create",
        );
      }
    }

    let categoryId: string | null = null;
    let priority: IncidentPriority = DEFAULT_PRIORITY;

    if (adminSetsCategory || adminSetsPriority) {
      if (adminSetsCategory) {
        categoryId = await this.resolveCategoryId(data.categoryId);
      }
      if (adminSetsPriority) {
        assertPriority(data.priority!);
        priority = data.priority!;
      }
      if (!adminSetsCategory || !adminSetsPriority) {
        const classified = await this.classification.classify(
          title,
          description,
        );
        if (!adminSetsCategory) {
          categoryId = classified.categoryId;
        }
        if (!adminSetsPriority) {
          priority = classified.priority ?? DEFAULT_PRIORITY;
        }
      }
    } else {
      const classified = await this.classification.classify(title, description);
      categoryId = classified.categoryId;
      priority = classified.priority ?? DEFAULT_PRIORITY;
    }

    const incident = await this.incidents.create({
      title,
      description,
      address,
      latitude: coordinates.latitude,
      longitude: coordinates.longitude,
      status: "OPEN",
      priority,
      categoryId,
      reporterId,
      assigneeId,
    });

    if (assigneeId && assigneeId !== actor.userId) {
      await this.notifyAssignment(assigneeId, incident.id, title);
    }

    if (this.clusters) {
      void this.clusters.onIncidentCreated(incident, actor.userId);
    }

    return this.toPublic(incident.id, actor);
  }

  async classifyBulk(
    actor: Actor,
    input: { incidentIds: string[] } | { allUnclassified: true },
  ): Promise<{
    classified: number;
    failed: number;
    skipped: number;
    results: Array<{
      id: string;
      categoryId: string | null;
      priority: IncidentPriority | null;
      status: "classified" | "failed" | "skipped";
    }>;
  }> {
    if (!hasElevatedPrivileges(actor.role)) {
      throw new ForbiddenError("Only admins can classify incidents");
    }

    if (!this.classification.isAvailable()) {
      throw new ServiceUnavailableError("LLM is not configured");
    }

    const incidentIds =
      "allUnclassified" in input
        ? (
            await this.incidents.list({
              categoryId: "unclassified",
              page: 1,
              pageSize: 50,
            })
          ).items.map((item) => item.id)
        : input.incidentIds;

    let classified = 0;
    let failed = 0;
    let skipped = 0;
    const results: Array<{
      id: string;
      categoryId: string | null;
      priority: IncidentPriority | null;
      status: "classified" | "failed" | "skipped";
    }> = [];

    for (const id of incidentIds) {
      const incident = await this.incidents.findById(id);
      if (!incident) {
        skipped++;
        results.push({
          id,
          categoryId: null,
          priority: null,
          status: "skipped",
        });
        continue;
      }

      const result = await this.classification.classify(
        incident.title,
        incident.description,
      );

      if (result.categoryId || result.priority) {
        await this.incidents.update(id, {
          ...(result.categoryId ? { categoryId: result.categoryId } : {}),
          ...(result.priority ? { priority: result.priority } : {}),
        });
        classified++;
        results.push({
          id,
          categoryId: result.categoryId,
          priority: result.priority,
          status: "classified",
        });
      } else {
        failed++;
        results.push({
          id,
          categoryId: null,
          priority: null,
          status: "failed",
        });
      }
    }

    return { classified, failed, skipped, results };
  }

  async listAssignees(actor: Actor): Promise<PublicUser[]> {
    if (!isStaff(actor.role)) {
      throw new ForbiddenError();
    }
    if (actor.role === "TECHNICIAN") {
      const technician = await this.users.findById(actor.userId);
      if (!technician) {
        throw new NotFoundError("User not found");
      }
      return [toPublicUser(technician)];
    }
    const users = await this.users.listByRoles([
      "TECHNICIAN",
      "TECH_LEAD",
      "ADMIN",
    ]);
    return users.map(toPublicUser);
  }

  async list(
    actor: Actor,
    filters?: ListIncidentsOptions,
  ): Promise<PaginatedResult<PublicIncident>> {
    if (filters?.categoryId) {
      await this.assertCategoryFilter(filters.categoryId);
    }
    if (filters?.assigneeId && filters.assigneeId !== "unassigned") {
      await this.assertAssigneeFilter(filters.assigneeId);
    }
    if (filters?.status) {
      assertStatus(filters.status);
    }
    if (filters?.priority) {
      assertPriority(filters.priority);
    }

    const result =
      actor.role === "CITIZEN"
        ? await this.incidents.listByReporter(actor.userId, filters)
        : await this.incidents.list(filters);

    return {
      ...result,
      items: result.items.map((incident) =>
        this.toPublicListItem(incident, actor),
      ),
    };
  }

  async getById(actor: Actor, id: string): Promise<PublicIncident> {
    const incident = await this.requireIncident(id);
    this.assertCanView(actor, incident.reporterId);
    return this.toPublic(id, actor);
  }

  async update(
    actor: Actor,
    id: string,
    data: UpdateIncidentData,
  ): Promise<PublicIncident> {
    if (actor.role === "CITIZEN") {
      throw new ForbiddenError("Citizens cannot update incidents");
    }

    const incident = await this.requireIncident(id);

    if (actor.role === "TECHNICIAN" && incident.status === "CLOSED") {
      throw new ForbiddenError("Technicians cannot update closed incidents");
    }

    const patch: UpdateIncidentData = {};

    const isUnassignedTechnician =
      actor.role === "TECHNICIAN" && incident.assigneeId !== actor.userId;

    if (isUnassignedTechnician) {
      const hasNonAssignmentUpdate =
        data.title !== undefined ||
        data.description !== undefined ||
        data.address !== undefined ||
        data.latitude !== undefined ||
        data.longitude !== undefined ||
        data.categoryId !== undefined ||
        data.priority !== undefined;
      if (hasNonAssignmentUpdate) {
        throw new ForbiddenError(
          "Technicians can only update assignment on unassigned incidents",
        );
      }
    }

    if (data.title !== undefined) {
      const title = data.title.trim();
      if (!title) throw new ValidationError("Title cannot be empty");
      patch.title = title;
    }
    if (data.description !== undefined) {
      const description = data.description.trim();
      if (!description) {
        throw new ValidationError("Description cannot be empty");
      }
      patch.description = description;
    }
    if (data.address !== undefined) {
      const address = data.address.trim();
      if (!address) throw new ValidationError("Address cannot be empty");
      patch.address = address;
    }

    if (data.latitude !== undefined || data.longitude !== undefined) {
      const latitude =
        data.latitude !== undefined ? data.latitude : incident.latitude;
      const longitude =
        data.longitude !== undefined ? data.longitude : incident.longitude;
      const coordinates = validateCoordinates(latitude, longitude);
      patch.latitude = coordinates.latitude;
      patch.longitude = coordinates.longitude;
    }

    if (data.assigneeId !== undefined) {
      if (actor.role === "TECHNICIAN") {
        this.assertTechnicianAssignee(actor, incident, data.assigneeId);
      } else if (data.assigneeId !== null) {
        await this.assertValidAssignee(data.assigneeId);
      }
      patch.assigneeId = data.assigneeId;
    }

    const effectiveAssigneeId =
      patch.assigneeId !== undefined ? patch.assigneeId : incident.assigneeId;

    const isTechnicianSelfAssign =
      actor.role === "TECHNICIAN" &&
      data.assigneeId === actor.userId &&
      incident.assigneeId === null &&
      incident.status === "OPEN";

    let autoStatus: IncidentStatus | undefined;
    if (
      patch.assigneeId !== undefined &&
      patch.assigneeId !== null &&
      patch.assigneeId !== incident.assigneeId &&
      incident.status === "OPEN"
    ) {
      const assignee = await this.users.findById(patch.assigneeId);
      if (assignee?.role === "TECHNICIAN") {
        autoStatus = "IN_PROGRESS";
      }
    }

    if (data.status !== undefined) {
      assertStatus(data.status);

      const skipStatusValidation =
        isTechnicianSelfAssign && data.status === "IN_PROGRESS";

      if (!skipStatusValidation) {
        if (isUnassignedTechnician && !isTechnicianSelfAssign) {
          throw new ForbiddenError(
            "Technicians can only change status on incidents assigned to them",
          );
        }

        this.assertStatusTransition(
          actor,
          { status: incident.status, assigneeId: effectiveAssigneeId },
          data.status,
        );
      }

      patch.status = data.status;
    } else if (autoStatus !== undefined) {
      patch.status = autoStatus;
    }

    if (data.categoryId !== undefined) {
      if (data.categoryId !== null) {
        await this.assertCategoryExists(data.categoryId);
      }
      patch.categoryId = data.categoryId;
    }

    if (data.priority !== undefined) {
      assertPriority(data.priority);
      patch.priority = data.priority;
    }

    const closingIncident =
      patch.status !== undefined &&
      patch.status !== incident.status &&
      patch.status === "CLOSED";

    let clusterIdOnClose: string | null = null;
    if (closingIncident && this.clusterRepository) {
      clusterIdOnClose =
        await this.clusterRepository.findClusterIdByIncidentId(id);
      if (
        clusterIdOnClose !== null &&
        typeof data.closeCluster !== "boolean"
      ) {
        throw new ValidationError(
          "closeCluster is required when closing an incident that belongs to a cluster",
        );
      }
    }

    const returningIncident =
      patch.status !== undefined &&
      patch.status !== incident.status &&
      isIncidentReturnTransition(incident.status, patch.status) &&
      effectiveAssigneeId !== null;

    let returnCommentBody: string | undefined;
    if (returningIncident) {
      returnCommentBody = this.assertReturnComment(data.returnComment);
    }

    await this.incidents.update(id, patch);

    if (
      data.assigneeId !== undefined &&
      data.assigneeId !== incident.assigneeId &&
      incident.assigneeId !== null
    ) {
      await this.revokeAssignmentNotification(incident.assigneeId, id);
    }

    if (
      data.assigneeId !== undefined &&
      data.assigneeId !== null &&
      data.assigneeId !== incident.assigneeId &&
      data.assigneeId !== actor.userId
    ) {
      await this.notifyAssignment(data.assigneeId, id, incident.title);
    }

    if (
      patch.status !== undefined &&
      patch.status !== incident.status &&
      patch.status === "RESOLVED"
    ) {
      await this.notifyResolved(actor.userId, id, incident.title);
    }

    if (returningIncident && returnCommentBody && effectiveAssigneeId) {
      await this.applyReturnSideEffects(
        actor.userId,
        id,
        incident.title,
        effectiveAssigneeId,
        returnCommentBody,
      );
    }

    if (closingIncident) {
      await this.applyCloseClusterSideEffects(
        id,
        incident,
        clusterIdOnClose,
        data.closeCluster,
      );
    }

    return this.toPublic(id, actor);
  }

  private async applyCloseClusterSideEffects(
    id: string,
    incident: { reporterId: string; title: string },
    clusterId: string | null,
    closeCluster: boolean | undefined,
  ): Promise<void> {
    if (!this.clusterRepository || !clusterId) {
      await this.notifyClosed(incident.reporterId, id, incident.title);
      return;
    }

    if (closeCluster === true) {
      const cluster =
        await this.clusterRepository.findByIdWithMembers(clusterId);
      if (cluster) {
        for (const member of cluster.members) {
          if (member.id === id) {
            await this.notifyClosed(incident.reporterId, id, incident.title);
            continue;
          }
          if (member.status === "CLOSED") {
            continue;
          }
          const full = await this.incidents.findById(member.id);
          if (!full) {
            continue;
          }
          await this.incidents.update(member.id, { status: "CLOSED" });
          await this.notifyClosed(full.reporterId, member.id, full.title);
        }
      }
      await this.clusterRepository.delete(clusterId);
      return;
    }

    await this.notifyClosed(incident.reporterId, id, incident.title);
    await this.clusterRepository.removeMember(clusterId, id);
    const remaining =
      await this.clusterRepository.findByIdWithMembers(clusterId);
    if (remaining && remaining.members.length === 0) {
      await this.clusterRepository.delete(clusterId);
    }
  }

  async delete(actor: Actor, id: string): Promise<void> {
    if (!hasElevatedPrivileges(actor.role)) {
      throw new ForbiddenError("Only admins can delete incidents");
    }

    await this.requireIncident(id);
    const attachmentRows = await this.attachments.listByIncident(id);
    for (const attachment of attachmentRows) {
      await this.files.delete(attachment.storageKey);
      await this.attachments.delete(attachment.id);
    }
    await this.incidents.delete(id);
  }

  async addAttachment(
    actor: Actor,
    incidentId: string,
    data: UploadAttachmentData,
  ): Promise<PublicIncidentAttachment> {
    if (actor.role === "TECHNICIAN") {
      throw new ForbiddenError("Technicians cannot upload attachments");
    }

    const incident = await this.requireIncident(incidentId);
    if (incident.status === "CLOSED" && actor.role === "CITIZEN") {
      throw new ForbiddenError(
        "Citizens cannot upload attachments on closed incidents",
      );
    }
    this.assertCanManageAttachments(actor, incident.reporterId);

    if (!ALLOWED_MIME_TYPES.has(data.mimeType)) {
      throw new ValidationError("Unsupported file type");
    }
    if (data.sizeBytes <= 0 || data.sizeBytes > MAX_ATTACHMENT_BYTES) {
      throw new ValidationError("Attachment exceeds maximum size of 5 MB");
    }

    const storageKey = `incidents/${incidentId}/${randomUUID()}-${data.fileName}`;
    await this.files.save(storageKey, data.content);
    const attachment = await this.attachments.create({
      incidentId,
      fileName: data.fileName,
      mimeType: data.mimeType,
      storageKey,
      sizeBytes: data.sizeBytes,
    });

    return toPublicIncidentAttachment(attachment);
  }

  async getAttachmentContent(
    actor: Actor,
    incidentId: string,
    attachmentId: string,
  ): Promise<AttachmentContent> {
    const incident = await this.requireIncident(incidentId);
    this.assertCanView(actor, incident.reporterId);

    const attachment = await this.attachments.findById(attachmentId);
    if (!attachment || attachment.incidentId !== incidentId) {
      throw new NotFoundError("Attachment not found");
    }

    const content = await this.files.read(attachment.storageKey);
    return {
      fileName: attachment.fileName,
      mimeType: attachment.mimeType,
      content,
    };
  }

  private toPublicListItem(
    incident: IncidentListItem,
    actor: Actor,
  ): PublicIncident {
    return toPublicIncident(
      incident,
      [],
      incident.categoryName,
      incident.assigneeName,
      actor.role !== "CITIZEN",
    );
  }

  private async toPublic(id: string, actor: Actor): Promise<PublicIncident> {
    const incident = await this.requireIncident(id);
    const rows = await this.attachments.listByIncident(id);
    const categoryName = incident.categoryId
      ? (await this.categories.findById(incident.categoryId))?.name ?? null
      : null;
    const assigneeName = incident.assigneeId
      ? (await this.users.findById(incident.assigneeId))?.name ?? null
      : null;
    return toPublicIncident(
      incident,
      rows.map(toPublicIncidentAttachment),
      categoryName,
      assigneeName,
      actor.role !== "CITIZEN",
    );
  }

  private async requireIncident(id: string) {
    const incident = await this.incidents.findById(id);
    if (!incident) {
      throw new NotFoundError("Incident not found");
    }
    return incident;
  }

  private assertCanView(actor: Actor, reporterId: string): void {
    if (actor.role === "CITIZEN" && actor.userId !== reporterId) {
      throw new ForbiddenError();
    }
  }

  private assertCanManageAttachments(actor: Actor, reporterId: string): void {
    if (hasElevatedPrivileges(actor.role)) return;
    if (actor.role === "CITIZEN" && actor.userId === reporterId) return;
    throw new ForbiddenError();
  }

  private assertStatusTransition(
    actor: Actor,
    incident: { status: IncidentStatus; assigneeId: string | null },
    next: IncidentStatus,
  ): void {
    if (next === incident.status) return;

    if (actor.role === "TECHNICIAN") {
      if (incident.assigneeId !== actor.userId) {
        throw new ForbiddenError(
          "Technicians can only update incidents assigned to them",
        );
      }
      if (next !== "RESOLVED") {
        throw new ForbiddenError(
          "Technicians can only mark incidents as resolved",
        );
      }
      if (incident.status !== "IN_PROGRESS") {
        throw new ForbiddenError(
          "Technicians can only resolve incidents in progress",
        );
      }
    }

    if (
      incident.status === "CLOSED" &&
      next !== "CLOSED" &&
      !hasElevatedPrivileges(actor.role)
    ) {
      throw new ForbiddenError("Only admins can reopen closed incidents");
    }
  }

  private assertTechnicianAssignee(
    actor: Actor,
    incident: { assigneeId: string | null },
    assigneeId: string | null,
  ): void {
    if (assigneeId !== null && assigneeId !== actor.userId) {
      throw new ForbiddenError(
        "Technicians can only assign incidents to themselves",
      );
    }
    if (
      assigneeId === actor.userId &&
      incident.assigneeId !== null &&
      incident.assigneeId !== actor.userId
    ) {
      throw new ForbiddenError("Incident is assigned to another technician");
    }
  }

  private assertReturnComment(returnComment: string | undefined): string {
    const trimmed = returnComment?.trim() ?? "";
    if (!trimmed) {
      throw new ValidationError(
        "returnComment is required when returning an assigned incident",
      );
    }
    if (trimmed.length > MAX_RETURN_COMMENT_LENGTH) {
      throw new ValidationError(
        `returnComment must be at most ${MAX_RETURN_COMMENT_LENGTH} characters`,
      );
    }
    return trimmed;
  }

  private async applyReturnSideEffects(
    authorId: string,
    incidentId: string,
    title: string,
    assigneeId: string,
    body: string,
  ): Promise<void> {
    if (this.comments) {
      await this.comments.create({
        incidentId,
        authorId,
        body,
        kind: "RETURN",
      });
    }
    await this.notifyReturned(assigneeId, incidentId, title);
  }

  private async notifyReturned(
    assigneeId: string,
    incidentId: string,
    title: string,
  ): Promise<void> {
    await this.notifications.create({
      userId: assigneeId,
      type: "INCIDENT_RETURNED",
      incidentId,
      message: `Te han devuelto la incidencia «${title}»`,
    });
  }

  private async notifyAssignment(
    userId: string,
    incidentId: string,
    title: string,
  ): Promise<void> {
    await this.notifications.create({
      userId,
      type: "INCIDENT_ASSIGNED",
      incidentId,
      message: `Te han asignado la incidencia «${title}»`,
    });
  }

  private async notifyResolved(
    actorUserId: string,
    incidentId: string,
    title: string,
  ): Promise<void> {
    const recipients = await this.users.listByRoles(["ADMIN", "TECH_LEAD"]);
    for (const recipient of recipients) {
      if (recipient.id === actorUserId) continue;
      await this.notifications.create({
        userId: recipient.id,
        type: "INCIDENT_RESOLVED",
        incidentId,
        message: `La incidencia «${title}» ha sido resuelta`,
      });
    }
  }

  private async notifyClosed(
    reporterId: string,
    incidentId: string,
    title: string,
  ): Promise<void> {
    await this.notifications.create({
      userId: reporterId,
      type: "INCIDENT_CLOSED",
      incidentId,
      message: `Tu incidencia «${title}» ha sido cerrada`,
    });
  }

  private async revokeAssignmentNotification(
    userId: string,
    incidentId: string,
  ): Promise<void> {
    await this.notifications.deleteByIncidentAndUser(
      incidentId,
      userId,
      "INCIDENT_ASSIGNED",
    );
  }

  private async assertValidAssignee(assigneeId: string): Promise<void> {
    const assignee = await this.users.findById(assigneeId);
    if (!assignee) {
      throw new NotFoundError("Assignee not found");
    }
    if (!isAssignableStaff(assignee.role)) {
      throw new ValidationError("Assignee must be a technician or admin");
    }
  }

  private async resolveCategoryId(
    categoryId: string | null | undefined,
  ): Promise<string | null> {
    if (categoryId === undefined || categoryId === null) {
      return null;
    }
    await this.assertCategoryExists(categoryId);
    return categoryId;
  }

  private async assertCategoryExists(categoryId: string): Promise<void> {
    const category = await this.categories.findById(categoryId);
    if (!category) {
      throw new NotFoundError("Category not found");
    }
  }

  private async assertCategoryFilter(categoryId: string): Promise<void> {
    const category = await this.categories.findById(categoryId);
    if (!category) {
      throw new ValidationError("Invalid category");
    }
  }

  private async assertAssigneeFilter(assigneeId: string): Promise<void> {
    const assignee = await this.users.findById(assigneeId);
    if (!assignee) {
      throw new ValidationError("Invalid assignee");
    }
  }
}
