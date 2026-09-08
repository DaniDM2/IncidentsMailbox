# Recluster incidents (async)

## Goal
An admin triggers AI grouping of OPEN/IN_PROGRESS incidents (optional selection). The API returns immediately with a job id; the UI polls until the job completes so the admin is not blocked.

## Flow
```mermaid
sequenceDiagram
  participant UI as IncidentsPage
  participant API as POST /api/clusters/recluster
  participant Ctrl as ClusterController.recluster
  participant Svc as IncidentClusterService
  participant JobRepo as ClusterJobRepository
  participant LLM as IncidentClusteringService
  participant ClusterRepo as IncidentClusterRepository

  UI->>API: { incidentIds? }
  API->>Ctrl: requireAuth + requireAdmin
  Ctrl->>Svc: enqueueRecluster(actor, incidentIds?)
  Svc->>JobRepo: create PENDING
  Ctrl-->>UI: 202 PublicClusterJob
  Svc->>Svc: runAsync runReclusterJob
  Svc->>JobRepo: RUNNING
  Svc->>LLM: proposeGroups(candidates)
  LLM-->>Svc: groups (>=5) + summaries
  loop each group
    Svc->>ClusterRepo: create(summary, incidentIds)
  end
  Svc->>JobRepo: COMPLETED
  UI->>API: GET /api/clusters/jobs/:id
  API-->>UI: status + result
```

## Ports & adapters
| Layer | Component |
|-------|-----------|
| Driving | `ClusterController.recluster`, `getJob` |
| Domain | `IncidentClusterService`, `IncidentClusteringService` |
| Driven | `ClusterJobRepository`, `IncidentClusterRepository`, `IncidentRepository`, `LlmService` |

## Errors
| Case | Error |
|------|-------|
| Non-admin | Forbidden → 403 |
| LLM not configured | ServiceUnavailable → 503 |
| Invalid incidentIds | Validation → 400 |
| Job not found | NotFound → 404 |
| Job runtime failure | Job status FAILED |
