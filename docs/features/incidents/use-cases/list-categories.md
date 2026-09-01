# Listar categorías de incidencias

## Goal
Usuarios autenticados consultan el catálogo de categorías disponibles para clasificar incidencias.

## Flow

```mermaid
sequenceDiagram
  participant Client
  participant IncidentCategoryController
  participant IncidentCategoryService
  participant IncidentCategoryRepository

  Client->>IncidentCategoryController: GET /categories
  IncidentCategoryController->>IncidentCategoryService: list(actor)
  IncidentCategoryService->>IncidentCategoryRepository: list()
  IncidentCategoryRepository-->>IncidentCategoryService: IncidentCategory[]
  IncidentCategoryService-->>IncidentCategoryController: PublicIncidentCategory[]
  IncidentCategoryController-->>Client: 200 JSON
```

## Ports & adapters
- **Driving:** `IncidentCategoryController`
- **Domain:** `IncidentCategoryService`
- **Driven:** `IncidentCategoryRepository`

## Errors
- `401` sin sesión
