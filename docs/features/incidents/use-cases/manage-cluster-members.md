# Manage cluster members

## Goal
An admin adds or removes open incidents from a cluster. Membership is many-to-many. Removing never deletes the summary; adding regenerates the summary only when the cluster has at least 5 open members.

## Flow
```mermaid
sequenceDiagram
  participant UI as IncidentClustersSection
  participant Add as POST /api/clusters/:id/members
  participant Rem as DELETE /api/clusters/:id/members/:incidentId
  participant Svc as IncidentClusterService
  participant LLM as IncidentClusteringService
  participant Repo as IncidentClusterRepository

  UI->>Add: { incidentId }
  Add->>Svc: addMember(actor, clusterId, incidentId)
  Svc->>Repo: addMember
  alt open members >= 5
    Svc->>LLM: generateSummary
    Svc->>Repo: update summary
  end
  Svc-->>UI: PublicIncidentCluster

  UI->>Rem: incidentId
  Rem->>Svc: removeMember
  Note over Svc: summary kept even if count < 5
  Svc-->>UI: PublicIncidentCluster
```

## Ports & adapters
| Layer | Component |
|-------|-----------|
| Driving | `ClusterController.addMember`, `removeMember` |
| Domain | `IncidentClusterService`, `IncidentClusteringService` |
| Driven | `IncidentClusterRepository`, `IncidentRepository`, `LlmService` |

## Errors
| Case | Error |
|------|-------|
| Non-admin | Forbidden → 403 |
| Cluster missing | NotFound → 404 |
| Incident not OPEN/IN_PROGRESS | Validation → 400 |
| Missing incidentId body | 400 |
