# Notificar asignación de incidencia

## Goal
Cuando un admin o técnico asigna una incidencia a un técnico/admin, el destinatario recibe una notificación in-app persistida.

## Flow

```mermaid
sequenceDiagram
  participant Client
  participant IncidentController
  participant IncidentService
  participant NotificationRepository
  participant IncidentRepository

  Client->>IncidentController: PATCH /incidents/:id assigneeId
  IncidentController->>IncidentService: update(actor, id, data)
  IncidentService->>IncidentRepository: update(id, patch)
  opt assigneeId changed and not self
    IncidentService->>NotificationRepository: create(...)
  end
  IncidentService-->>IncidentController: PublicIncident
  Client->>NotificationController: GET /notifications
  NotificationController-->>Client: PublicNotification[]
```

## Ports & adapters
- **Driving:** `IncidentController`, `NotificationController`
- **Domain:** `IncidentService`, `NotificationService`
- **Driven:** `IncidentRepository`, `NotificationRepository`

## Errors
- `403` al marcar notificación ajena
- `404` notificación inexistente

## Reglas
- Se crea notificación en `create` (admin con assignee) y en `update` cuando cambia `assigneeId`.
- No se notifica si el actor se auto-asigna.
- Se elimina la notificación de asignación del técnico anterior cuando se quita o cambia el `assigneeId`.
