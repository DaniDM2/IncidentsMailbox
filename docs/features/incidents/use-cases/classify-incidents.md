# Classify incidents (bulk)

## Goal
An admin or tech lead classifies incidents via LLM into category and priority: either a selected set of IDs, or all currently unclassified (`categoryId` null) when nothing is selected.

## Flow
```mermaid
sequenceDiagram
    participant UI as StaffIncidentsSection
    participant API as POST /api/incidents/classify
    participant Ctrl as IncidentController.classifyBulk
    participant Svc as IncidentService.classifyBulk
    participant Cls as IncidentClassificationService
    participant LLM as LlmService
    participant Repo as IncidentRepository

    alt selection present
        UI->>API: { incidentIds: string[] }
    else no selection
        UI->>API: { allUnclassified: true }
    end
    API->>Ctrl: requireAuth + requireElevated
    Ctrl->>Svc: classifyBulk(actor, input)
    Svc->>Cls: isAvailable()
    alt LLM unavailable
        Svc-->>Ctrl: ServiceUnavailableError
    end
    alt allUnclassified
        Svc->>Repo: list categoryId=unclassified pageSize=50
        Svc->>Svc: use listed ids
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
| Driven | `IncidentRepository` (`categoryId: "unclassified"` → null), `LlmService`, `IncidentCategoryRepository` |

## Errors
| Case | Error |
|------|-------|
| Non-elevated caller | `ForbiddenError` → 403 |
| LLM not configured | `ServiceUnavailableError` → 503 |
| Empty body, both modes, or invalid `incidentIds` | 400 |
| More than 50 `incidentIds` | 400 |
| `allUnclassified` with more than 50 pending | First 50 only; repeat to continue |
| Incident not found | Skipped in results |
