export type IncidentAttachment = {
  id: string;
  incidentId: string;
  fileName: string;
  mimeType: string;
  storageKey: string;
  sizeBytes: number;
  createdAt: Date;
};

export type PublicIncidentAttachment = {
  id: string;
  fileName: string;
  mimeType: string;
  url: string;
};

export function toPublicIncidentAttachment(
  attachment: IncidentAttachment,
): PublicIncidentAttachment {
  return {
    id: attachment.id,
    fileName: attachment.fileName,
    mimeType: attachment.mimeType,
    url: `/api/incidents/${attachment.incidentId}/attachments/${attachment.id}`,
  };
}
