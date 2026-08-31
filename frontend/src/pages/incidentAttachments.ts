export const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

export function validateAttachmentFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return "Solo se permiten imágenes JPEG, PNG o WebP";
  }
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return "La imagen no puede superar 5 MB";
  }
  return null;
}
