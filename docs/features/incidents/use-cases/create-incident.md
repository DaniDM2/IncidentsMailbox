# Crear incidencia

## Goal
Un ciudadano reporta una incidencia en el buzón. Un admin puede crear incidencias en nombre de cualquier usuario y asignar técnico al crear. Opcionalmente se asigna una categoría.

## Flow

```mermaid
sequenceDiagram
  participant Client
  participant IncidentController
  participant IncidentService
  participant UserRepository
  participant IncidentCategoryRepository
  participant IncidentRepository

  Client->>IncidentController: POST /incidents
  IncidentController->>IncidentService: create(actor, data)
  opt categoryId present
    IncidentService->>IncidentCategoryRepository: findById(categoryId)
  end
  IncidentService->>UserRepository: findById(reporterId)
  IncidentService->>IncidentRepository: create(...)
  IncidentRepository-->>IncidentService: Incident
  IncidentService-->>IncidentController: PublicIncident
  IncidentController-->>Client: 201 JSON
```

## Ports & adapters
- **Driving:** `IncidentController`
- **Domain:** `IncidentService`
- **Driven:** `IncidentRepository`, `UserRepository`, `IncidentCategoryRepository`

## Errors
- `400` datos obligatorios inválidos o coordenadas parciales
- `403` técnico intenta crear
- `404` reporter, assignee o categoría inexistente
