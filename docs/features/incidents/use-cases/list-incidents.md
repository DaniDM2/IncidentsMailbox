# Listar incidencias

## Goal
Usuarios autenticados consultan incidencias según su rol: ciudadano solo las propias; técnico y admin ven el listado completo.

## Flow

```mermaid
sequenceDiagram
  participant Client
  participant IncidentController
  participant IncidentService
  participant IncidentRepository

  Client->>IncidentController: GET /incidents
  IncidentController->>IncidentService: list(actor)
  alt CITIZEN
    IncidentService->>IncidentRepository: listByReporter(actorId)
  else TECHNICIAN or ADMIN
    IncidentService->>IncidentRepository: list()
  end
  IncidentRepository-->>IncidentService: Incident[]
  IncidentService-->>IncidentController: PublicIncident[]
  IncidentController-->>Client: 200 JSON
```

## Ports & adapters
- **Driving:** `IncidentController`
- **Domain:** `IncidentService`
- **Driven:** `IncidentRepository`, `IncidentAttachmentRepository`

## Errors
- `401` sin sesión
