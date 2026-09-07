# Update incident priority

## Goal
Technicians (on incidents assigned to them) and admins can change an incident's priority. Citizens never see `priority` in API responses or UI.

## Flow
```mermaid
sequenceDiagram
  participant UI as IncidentDetailPage
  participant API as PATCH /api/incidents/:id
  participant Ctrl as IncidentController.update
  participant Svc as IncidentService.update
  participant Repo as IncidentRepository

  UI->>API: { priority }
  API->>Ctrl: requireAuth
  Ctrl->>Svc: update(actor, id, data)
  alt CITIZEN
    Svc-->>Ctrl: ForbiddenError
  else unassigned TECHNICIAN changing priority
    Svc-->>Ctrl: ForbiddenError
  else ADMIN or assigned TECHNICIAN
    Svc->>Repo: update(id, { priority })
    Svc-->>Ctrl: PublicIncident with priority
  end
  Ctrl-->>UI: 200 JSON
```

## Ports & adapters
- **Driving:** `IncidentController.update`
- **Domain:** `IncidentService.update`
- **Driven:** `IncidentRepository`

## Errors
- `400` invalid priority enum
- `403` citizen update; unassigned technician changing priority
- `404` incident not found
