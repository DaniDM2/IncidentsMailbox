# Crear incidencia

## Goal
Un ciudadano reporta una incidencia en el buzón. Un admin puede crear incidencias en nombre de cualquier usuario y asignar técnico al crear. La categoría se asigna automáticamente con IA (título + descripción), salvo que un admin envíe `categoryId`.

## Flow

```mermaid
sequenceDiagram
  participant Client
  participant IncidentController
  participant IncidentService
  participant Classification as IncidentClassificationService
  participant LlmService
  participant Categories as IncidentCategoryRepository
  participant IncidentRepository

  Client->>IncidentController: POST /incidents
  IncidentController->>IncidentService: create(actor, data)
  alt admin with categoryId
    IncidentService->>Categories: findById(categoryId)
  else needs AI
    IncidentService->>Classification: classify(title, description)
    Classification->>Categories: list()
    Classification->>LlmService: invoke(json_object)
    LlmService-->>Classification: categoryId or fail
    Classification-->>IncidentService: categoryId or null
  end
  IncidentService->>IncidentRepository: create(...)
  IncidentService-->>IncidentController: PublicIncident
  IncidentController-->>Client: 201 JSON
```

## Ports & adapters
- **Driving:** `IncidentController`
- **Domain:** `IncidentService`, `IncidentClassificationService`
- **Driven:** `IncidentRepository`, `UserRepository`, `IncidentCategoryRepository`, `LlmService`

## Errors
- `400` datos obligatorios inválidos o coordenadas parciales
- `403` técnico intenta crear; ciudadano envía `categoryId`
- `404` reporter, assignee o categoría (admin) inexistente
- Si la IA no está configurada o falla: la incidencia se crea igual con `categoryId: null`
