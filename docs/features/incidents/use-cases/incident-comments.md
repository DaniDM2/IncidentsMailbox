# Comentarios de incidencia

## Goal
El personal (`TECHNICIAN`, `TECH_LEAD`, `ADMIN`) consulta y añade comentarios append-only en el detalle de una incidencia. Los ciudadanos no tienen acceso. Las devoluciones crean comentarios con `kind: RETURN` desde el update de estado.

## Flow

```mermaid
sequenceDiagram
  participant Client
  participant IncidentController
  participant IncidentCommentService
  participant IncidentCommentRepository
  participant IncidentRepository

  Client->>IncidentController: GET /incidents/:id/comments
  IncidentController->>IncidentCommentService: list(actor, id)
  IncidentCommentService->>IncidentRepository: findById
  IncidentCommentService->>IncidentCommentRepository: listByIncident
  IncidentCommentService-->>IncidentController: PublicIncidentComment[]

  Client->>IncidentController: POST /incidents/:id/comments body
  IncidentController->>IncidentCommentService: add(actor, id, body)
  IncidentCommentService->>IncidentCommentRepository: create kind GENERAL
  IncidentCommentService-->>IncidentController: PublicIncidentComment
```

## Ports & adapters
- **Driving:** `IncidentController`
- **Domain:** `IncidentCommentService`
- **Driven:** `IncidentCommentRepository`, `IncidentRepository`, `UserRepository`

## Errors
- `403` ciudadano u actor no staff
- `404` incidencia inexistente
- `400` body vacío, incidencia `CLOSED`, o body demasiado largo

## Reglas
- Listar comentarios está permitido en cualquier estado (incluido `CLOSED`)
- Añadir comentarios libres solo si la incidencia no está `CLOSED`
