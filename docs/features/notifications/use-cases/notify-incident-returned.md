# Notificar devolución de incidencia

## Goal
Cuando un `ADMIN` o `TECH_LEAD` devuelve una incidencia asignada (`RESOLVED`→`IN_PROGRESS`/`OPEN`, o `CLOSED`→`IN_PROGRESS`), el técnico asignado recibe una notificación in-app `INCIDENT_RETURNED` y el motivo queda en el histórico de comentarios como `RETURN`.

## Flow

```mermaid
sequenceDiagram
  participant Client
  participant IncidentController
  participant IncidentService
  participant IncidentCommentRepository
  participant NotificationRepository

  Client->>IncidentController: PATCH status + returnComment
  IncidentController->>IncidentService: update(actor, id, data)
  IncidentService->>IncidentService: detect return + validate returnComment
  IncidentService->>IncidentService: persist status
  IncidentService->>IncidentCommentRepository: create kind RETURN
  IncidentService->>NotificationRepository: create INCIDENT_RETURNED for assignee
  IncidentService-->>IncidentController: PublicIncident
```

## Ports & adapters
- **Driving:** `IncidentController`
- **Domain:** `IncidentService`
- **Driven:** `IncidentCommentRepository`, `NotificationRepository`, `IncidentRepository`

## Errors
- `400` si falta `returnComment` en una devolución con asignado
- Sin errores específicos de notificación tras persistir el estado

## Reglas
- Solo en transición real de estado con `assigneeId` efectivo no nulo
- Transiciones: `RESOLVED`→`IN_PROGRESS`, `RESOLVED`→`OPEN`, `CLOSED`→`IN_PROGRESS`
- Mensaje: `Te han devuelto la incidencia «{title}»`
