# Rol jefe técnico (TECH_LEAD)

## Goal
El jefe técnico opera igual que un administrador en incidencias, clusters e IA, pero no puede gestionar cuentas de usuario.

## Flow

```mermaid
sequenceDiagram
  participant Client
  participant Middleware
  participant IncidentService
  participant UserController

  Client->>Middleware: Ruta operativa (clusters, classify, AI)
  Middleware->>Middleware: requireElevated (ADMIN o TECH_LEAD)
  Middleware->>IncidentService: operación

  Client->>Middleware: GET/POST /api/admin/users
  Middleware->>Middleware: requireAdmin (solo ADMIN)
  alt TECH_LEAD
    Middleware-->>Client: 403 Forbidden
  else ADMIN
    Middleware->>UserController: CRUD usuarios
  end
```

## Ports & adapters
- **Driving:** middleware `requireAdmin` / `requireElevated`, controllers de incidencias, clusters, AI, usuarios
- **Domain:** helpers `canManageUsers` / `hasElevatedPrivileges` en `User`
- **Driven:** `UserRepository.listByRoles` (assignees y notifs incluyen `TECH_LEAD`)

## Errors
- `403` si TECH_LEAD intenta gestionar usuarios
- `403` si TECHNICIAN/CITIZEN intenta operaciones elevadas
