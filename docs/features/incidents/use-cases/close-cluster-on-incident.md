# Close cluster on incident close

## Goal
When an elevated user closes an incident that belongs to a cluster, the UI asks whether to close only that incident (and remove it from the cluster) or close every member and delete the cluster.

## Flow
```mermaid
sequenceDiagram
  participant UI as IncidentDetailPage
  participant API as PATCH /api/incidents/:id
  participant Ctrl as IncidentController
  participant Svc as IncidentService
  participant Incidents as IncidentRepository
  participant Clusters as IncidentClusterRepository

  UI->>UI: status CLOSED and membership via memberIds
  UI->>UI: dialog Solo esta / Todo el grupo / Cancelar
  alt Cancelar
    UI-->>UI: abort
  else Solo esta closeCluster false
    UI->>API: status CLOSED closeCluster false
    API->>Svc: update
    Svc->>Incidents: update CLOSED
    Svc->>Clusters: removeMember
    opt empty
      Svc->>Clusters: delete
    end
  else Todo el grupo closeCluster true
    UI->>API: status CLOSED closeCluster true
    API->>Svc: update
    Svc->>Incidents: CLOSED on all non-closed members
    Svc->>Clusters: delete
  end
```

## Ports & adapters
| Layer | Component |
|-------|-----------|
| Driving | `IncidentController.update` |
| Domain | `IncidentService` |
| Driven | `IncidentRepository`, `IncidentClusterRepository`, `NotificationRepository` |

## Errors
| Case | Error |
|------|-------|
| Clustered close without `closeCluster` boolean | Validation → 400 |
| Citizen update | Forbidden → 403 |
