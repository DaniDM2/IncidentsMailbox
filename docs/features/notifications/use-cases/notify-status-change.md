# Notificar resolución y cierre de incidencia

## Goal
Cuando una incidencia pasa a resuelta, todos los `ADMIN` y `TECH_LEAD` (salvo el actor) reciben una notificación in-app. Cuando se cierra, el ciudadano reporter recibe una notificación in-app.

## Flow

```mermaid
sequenceDiagram
  participant Client
  participant IncidentController
  participant IncidentService
  participant UserRepository
  participant NotificationRepository

  Client->>IncidentController: PATCH /incidents/:id status
  IncidentController->>IncidentService: update(actor, id, data)
  IncidentService->>IncidentService: persist status
  alt status became RESOLVED
    IncidentService->>UserRepository: listByRoles ADMIN, TECH_LEAD
    loop each admin/tech lead except actor
      IncidentService->>NotificationRepository: create INCIDENT_RESOLVED
    end
  end
  alt status became CLOSED
    IncidentService->>NotificationRepository: create INCIDENT_CLOSED for reporter
  end
  IncidentService-->>IncidentController: PublicIncident
```

## Ports & adapters
- **Driving:** `IncidentController`, `NotificationController`
- **Domain:** `IncidentService`, `NotificationService`
- **Driven:** `UserRepository`, `NotificationRepository`, `IncidentRepository`

## Errors
- Sin errores específicos de notificación; fallos de autorización/validación del update de incidencia.

## Reglas
- Solo en transición real de estado (`patch.status !== incident.status`).
- `RESOLVED` → `INCIDENT_RESOLVED` a todos los `ADMIN` y `TECH_LEAD` excepto el actor.
- `CLOSED` → `INCIDENT_CLOSED` al `reporterId`.
- No se notifica en transiciones a `OPEN` o `IN_PROGRESS`.
