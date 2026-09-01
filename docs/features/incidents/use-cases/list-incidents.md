# Listar incidencias

## Goal
Usuarios autenticados consultan incidencias según su rol: ciudadano solo las propias; técnico y admin ven el listado completo. Opcionalmente filtran por categoría.

## Flow

```mermaid
sequenceDiagram
  participant Client
  participant IncidentController
  participant IncidentService
  participant IncidentRepository
  participant IncidentCategoryRepository

  Client->>IncidentController: GET /incidents?categoryId=...
  IncidentController->>IncidentService: list(actor, filters)
  opt categoryId present
    IncidentService->>IncidentCategoryRepository: findById(categoryId)
  end
  alt CITIZEN
    IncidentService->>IncidentRepository: listByReporter(actorId, filters)
  else TECHNICIAN or ADMIN
    IncidentService->>IncidentRepository: list(filters)
  end
  IncidentRepository-->>IncidentService: Incident[]
  IncidentService-->>IncidentController: PublicIncident[]
  IncidentController-->>Client: 200 JSON
```

## Ports & adapters
- **Driving:** `IncidentController`
- **Domain:** `IncidentService`
- **Driven:** `IncidentRepository`, `IncidentAttachmentRepository`, `IncidentCategoryRepository`

## Errors
- `401` sin sesión
- `400` categoryId de filtro inválido
