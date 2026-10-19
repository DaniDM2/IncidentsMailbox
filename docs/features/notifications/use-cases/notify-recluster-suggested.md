# Notificar sugerencia de recluster

## Goal
Tras crear una incidencia, si quedan ≥10 OPEN/IN_PROGRESS sin cluster, no hay job PENDING/RUNNING y no se notificó `RECLUSTER_SUGGESTED` en las últimas 24h, todos los `ADMIN` y `TECH_LEAD` (salvo el actor) reciben una notificación in-app para lanzar el agrupado manual.

## Flow

```mermaid
sequenceDiagram
  participant Client
  participant IncidentController
  participant IncidentService
  participant IncidentClusterService
  participant ClusterJobRepository
  participant UserRepository
  participant NotificationRepository

  Client->>IncidentController: POST /incidents
  IncidentController->>IncidentService: create
  IncidentService->>IncidentService: persist incident
  IncidentService->>IncidentClusterService: onIncidentCreated
  IncidentClusterService->>IncidentClusterService: tryAttachNewIncident
  IncidentClusterService->>IncidentClusterService: listUngroupedCandidates
  alt count gte 10 and no active job and cooldown ok
    IncidentClusterService->>ClusterJobRepository: hasActive
    IncidentClusterService->>NotificationRepository: findLatestByType RECLUSTER_SUGGESTED
    IncidentClusterService->>UserRepository: listByRoles ADMIN TECH_LEAD
    loop each recipient except actor
      IncidentClusterService->>NotificationRepository: create RECLUSTER_SUGGESTED
    end
  end
```

## Ports & adapters
- **Driving:** `IncidentController`
- **Domain:** `IncidentService`, `IncidentClusterService`
- **Driven:** `ClusterJobRepository`, `NotificationRepository`, `UserRepository`, `IncidentClusterRepository`, `IncidentRepository`

## Errors
- Best-effort: fallos de attach/notificación no fallan la creación de incidencia.

## Reglas
- Umbral: `RECLUSTER_SUGGEST_THRESHOLD` (10).
- Cooldown: `RECLUSTER_SUGGEST_COOLDOWN_MS` (24h) desde el último `RECLUSTER_SUGGESTED`.
- No notificar si hay job `PENDING` o `RUNNING`.
- Contar candidatas después del attach best-effort.
- `incidentId` de la notificación = incidencia que disparó el chequeo.
- CTA in-app: «Reagrupar con IA» → `/#clusters` (home) con `autoRecluster` (scroll a Resumen de grupos, feedback y mismo job que «Reagrupar con IA» en incidencias).
