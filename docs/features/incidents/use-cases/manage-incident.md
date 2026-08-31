# Gestionar incidencia

## Goal
Técnicos y admins actualizan estado, asignación y datos de una incidencia. Admins también pueden eliminarla. Ciudadanos solo consultan las suyas.

## Flow

```mermaid
sequenceDiagram
  participant Client
  participant IncidentController
  participant IncidentService
  participant IncidentRepository
  participant UserRepository

  Client->>IncidentController: PATCH /incidents/:id
  IncidentController->>IncidentService: update(actor, id, data)
  IncidentService->>IncidentRepository: findById(id)
  opt assigneeId
    IncidentService->>UserRepository: findById(assigneeId)
  end
  IncidentService->>IncidentRepository: update(id, patch)
  opt assigneeId changed
    IncidentService->>UserRepository: findById(assigneeId)
    IncidentService->>NotificationRepository: create(...)
  end
  IncidentService-->>IncidentController: PublicIncident
  IncidentController-->>Client: 200 JSON
```

## Ports & adapters
- **Driving:** `IncidentController`
- **Domain:** `IncidentService`
- **Driven:** `IncidentRepository`, `UserRepository`, `NotificationRepository`

## Errors
- `403` ciudadano intenta editar; técnico intenta reabrir `CLOSED`
- `404` incidencia o assignee inexistente
- `400` validación de campos o status inválido

## Delete (admin)
`DELETE /incidents/:id` elimina incidencia, adjuntos en BD y ficheros en `FileStorage`.
