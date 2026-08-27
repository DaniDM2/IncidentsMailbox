import type { IncidentAttachment } from "../entities/IncidentAttachment.js";

export type CreateIncidentAttachmentInput = {
  incidentId: string;
  fileName: string;
  mimeType: string;
  storageKey: string;
  sizeBytes: number;
};

export interface IncidentAttachmentRepository {
  listByIncident(incidentId: string): Promise<IncidentAttachment[]>;
  findById(id: string): Promise<IncidentAttachment | null>;
  create(input: CreateIncidentAttachmentInput): Promise<IncidentAttachment>;
  delete(id: string): Promise<void>;
  deleteByIncident(incidentId: string): Promise<void>;
}
