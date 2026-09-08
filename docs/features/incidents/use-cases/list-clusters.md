# List incident clusters

## Goal
An admin reviews AI-assisted groups of related open incidents with a summary paragraph to reduce noise.

## Flow
```mermaid
sequenceDiagram
  participant UI as IncidentsPage
  participant API as GET /api/clusters
  participant Ctrl as ClusterController.list
  participant Svc as IncidentClusterService.list
  participant Repo as IncidentClusterRepository

  UI->>API: credentials cookie
  API->>Ctrl: requireAuth + requireAdmin
  Ctrl->>Svc: list(actor)
  Svc->>Repo: listWithMembers()
  Repo-->>Svc: clusters + members
  Svc-->>Ctrl: PublicIncidentCluster[]
  Ctrl-->>UI: 200 { items }
```

## Ports & adapters
| Layer | Component |
|-------|-----------|
| Driving | `ClusterController.list` |
| Domain | `IncidentClusterService.list` |
| Driven | `IncidentClusterRepository` |

## Errors
| Case | Error |
|------|-------|
| Non-admin | `ForbiddenError` → 403 |
| Unauthenticated | 401 |
