# Manage cluster members

## Goal
An admin (or tech lead) adds or removes open incidents from a cluster on the incident detail page. The clusters summary list is read-only (links to detail). Membership is exclusive: an incident belongs to at most one cluster. Adding an incident that is already in another cluster moves it (and deletes the source cluster if it becomes empty). Removing never deletes the summary; adding regenerates the summary only when the cluster has at least 5 open members.

## Flow
```mermaid
sequenceDiagram
  participant Detail as IncidentDetailPage
  participant Add as POST /api/clusters/:id/members
  participant Rem as DELETE /api/clusters/:id/members/:incidentId
  participant Svc as IncidentClusterService
  participant LLM as IncidentClusteringService
  participant Repo as IncidentClusterRepository

  Detail->>Add: { incidentId } from selected group
  Add->>Svc: addMember(actor, clusterId, incidentId)
  alt already in another cluster
    Svc->>Repo: removeMember previous
    opt previous empty
      Svc->>Repo: delete previous
    end
  end
  Svc->>Repo: addMember
  alt open members >= 5
    Svc->>LLM: generateSummary
    Svc->>Repo: update summary
  end
  Svc-->>Detail: PublicIncidentCluster

  Detail->>Rem: Quitar del grupo
  Rem->>Svc: removeMember
  Note over Svc: summary kept even if count < 5
  Svc-->>Detail: PublicIncidentCluster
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
| Non-elevated | Forbidden → 403 |
| Cluster missing | NotFound → 404 |
| Incident not OPEN/IN_PROGRESS | Validation → 400 |
| Missing incidentId body | 400 |
