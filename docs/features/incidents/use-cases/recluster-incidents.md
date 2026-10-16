# Recluster incidents (async)

## Goal
An admin triggers AI grouping of OPEN/IN_PROGRESS incidents that are not yet in any cluster (optional selection). The API returns immediately with a job id; the UI polls until the job completes so the admin is not blocked. The LLM may attach each ungrouped incident to at most one existing cluster (by summary) and/or create new groups of at least 5. An incident never appears in more than one cluster.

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
  API->>Ctrl: requireAuth + requireElevated
  Ctrl->>Svc: enqueueRecluster(actor, incidentIds?)
  Svc->>JobRepo: create PENDING
  Ctrl-->>UI: 202 PublicClusterJob
  Svc->>Svc: runAsync runReclusterJob
  Svc->>JobRepo: RUNNING
  Svc->>ClusterRepo: listClusteredIncidentIds
  Svc->>Svc: filter already clustered candidates
  Svc->>ClusterRepo: listClusterSummaries
  Svc->>LLM: proposeGroups(candidates, existing)
  LLM-->>Svc: attachments + groups (>=5)
  loop each attachment first cluster only
    Svc->>ClusterRepo: addMember
  end
  loop each new group
    Svc->>Svc: skip if high overlap or already used in this job
    Svc->>ClusterRepo: create(summary, incidentIds)
  end
  Svc->>JobRepo: COMPLETED created + attached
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
| Non-elevated | Forbidden → 403 |
| LLM not configured | ServiceUnavailable → 503 |
| Invalid incidentIds | Validation → 400 |
| Job not found | NotFound → 404 |
| Job runtime failure | Job status FAILED |
