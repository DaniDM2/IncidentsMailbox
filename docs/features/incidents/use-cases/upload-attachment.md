# Subir adjunto

## Goal
Ciudadanos suben fotos a sus incidencias; admins pueden subir a cualquiera. Técnicos no suben archivos.

## Flow

```mermaid
sequenceDiagram
  participant Client
  participant IncidentController
  participant IncidentService
  participant FileStorage
  participant IncidentAttachmentRepository

  Client->>IncidentController: POST /incidents/:id/attachments (multipart)
  IncidentController->>IncidentService: addAttachment(actor, id, file)
  IncidentService->>FileStorage: save(storageKey, buffer)
  IncidentService->>IncidentAttachmentRepository: create(...)
  IncidentService-->>IncidentController: PublicIncidentAttachment
  IncidentController-->>Client: 201 JSON
```

Descarga: `GET /incidents/:id/attachments/:attachmentId` devuelve el binario tras comprobar acceso.

## Ports & adapters
- **Driving:** `IncidentController` + multer
- **Domain:** `IncidentService`
- **Driven:** `FileStorage` (`LocalFileStorage`), `IncidentAttachmentRepository`

En Docker Compose, `LocalFileStorage` persiste en el volumen `uploads_data` montado en `UPLOAD_DIR=/app/uploads` del backend. En desarrollo local, el directorio por defecto es `uploads/` (configurable con `UPLOAD_DIR`).

## Errors
- `400` sin fichero, tipo no permitido o > 5 MB
- `403` técnico o ciudadano sobre incidencia ajena
- `404` incidencia inexistente

Tipos permitidos: `image/jpeg`, `image/png`, `image/webp`.
