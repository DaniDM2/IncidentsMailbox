# Classify incidents (bulk)

## Goal
An admin selects one or more incidents and classifies them via LLM into the appropriate category and priority.

## Flow
```mermaid
sequenceDiagram
    participant UI as IncidentsPage
    participant API as POST /api/incidents/classify
    participant Ctrl as IncidentController.classifyBulk
    participant Svc as IncidentService.classifyBulk
    participant Cls as IncidentClassificationService
    participant LLM as LlmService
    participant Repo as IncidentRepository

    UI->>API: { incidentIds: string[] }
    API->>Ctrl: requireAuth + requireAdmin
    Ctrl->>Svc: classifyBulk(actor, incidentIds)
    Svc->>Cls: isAvailable()
    alt LLM unavailable
        Svc-->>Ctrl: ServiceUnavailableError
    end
    loop each incidentId
        Svc->>Repo: findById(id)
        alt not found
            Svc->>Svc: skip
        else found
            Svc->>Cls: classify(title, description)
            Cls->>LLM: invoke(messages, json_object)
            LLM-->>Cls: { categoryId, priority }
            alt categoryId or priority valid
                Svc->>Repo: update(id, partial fields)
            else both null
                Svc->>Svc: failed
            end
        end
    end
    Svc-->>Ctrl: { classified, failed, skipped, results }
    Ctrl-->>UI: 200 JSON
```

## Ports & adapters
| Layer | Component |
|-------|-----------|
| Driving | `IncidentController.classifyBulk` |
| Domain | `IncidentService.classifyBulk`, `IncidentClassificationService` |
| Driven | `IncidentRepository`, `LlmService`, `IncidentCategoryRepository` |

## Errors
| Case | Error |
|------|-------|
| Non-admin caller | `ForbiddenError` → 403 |
| LLM not configured | `ServiceUnavailableError` → 503 |
| Empty or invalid body | 400 |
| Incident not found | Skipped in results |
