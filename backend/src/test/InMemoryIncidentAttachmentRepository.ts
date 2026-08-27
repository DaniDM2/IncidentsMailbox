import type { IncidentAttachment } from "../domain/entities/IncidentAttachment.js";
import type {
  CreateIncidentAttachmentInput,
  IncidentAttachmentRepository,
} from "../domain/repositories/IncidentAttachmentRepository.js";

export class InMemoryIncidentAttachmentRepository
  implements IncidentAttachmentRepository
{
  private attachments = new Map<string, IncidentAttachment>();
  private seq = 0;

  async listByIncident(incidentId: string): Promise<IncidentAttachment[]> {
    return [...this.attachments.values()]
      .filter((attachment) => attachment.incidentId === incidentId)
      .map((attachment) => ({ ...attachment }));
  }

  async findById(id: string): Promise<IncidentAttachment | null> {
    const attachment = this.attachments.get(id);
    return attachment ? { ...attachment } : null;
  }

  async create(
    input: CreateIncidentAttachmentInput,
  ): Promise<IncidentAttachment> {
    this.seq += 1;
    const attachment: IncidentAttachment = {
      id: `attachment-${this.seq}`,
      incidentId: input.incidentId,
      fileName: input.fileName,
      mimeType: input.mimeType,
      storageKey: input.storageKey,
      sizeBytes: input.sizeBytes,
      createdAt: new Date(),
    };
    this.attachments.set(attachment.id, attachment);
    return { ...attachment };
  }

  async delete(id: string): Promise<void> {
    this.attachments.delete(id);
  }

  async deleteByIncident(incidentId: string): Promise<void> {
    for (const [id, attachment] of this.attachments.entries()) {
      if (attachment.incidentId === incidentId) {
        this.attachments.delete(id);
      }
    }
  }
}
