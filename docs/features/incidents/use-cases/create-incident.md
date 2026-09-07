# Create incident

## Goal
A citizen reports an incident. An admin can create on behalf of any user and assign a technician. Category and priority are assigned automatically via LLM (title + description), unless an admin sends `categoryId` and/or `priority`.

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
  alt admin with categoryId and priority
    IncidentService->>Categories: findById(categoryId)
  else needs AI for missing fields
    IncidentService->>Classification: classify(title, description)
    Classification->>Categories: list()
    Classification->>LlmService: invoke(json_object)
    LlmService-->>Classification: categoryId and priority
    Classification-->>IncidentService: both fields validated
  end
  IncidentService->>IncidentRepository: create(... priority default MEDIUM)
  Note over IncidentService: PublicIncident omits priority for CITIZEN
  IncidentService-->>IncidentController: PublicIncident
  IncidentController-->>Client: 201 JSON
```

## Ports & adapters
- **Driving:** `IncidentController`
- **Domain:** `IncidentService`, `IncidentClassificationService`
- **Driven:** `IncidentRepository`, `UserRepository`, `IncidentCategoryRepository`, `LlmService`

## Errors
- `400` invalid required data, partial coordinates, or invalid priority
- `403` technician creates; citizen sends `categoryId` or `priority`
- `404` reporter, assignee or category (admin) not found
- If LLM is unavailable or fails: incident is still created with `categoryId: null` and `priority: MEDIUM`
