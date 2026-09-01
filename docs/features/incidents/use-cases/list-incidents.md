# Listar incidencias

## Goal
Usuarios autenticados consultan incidencias según su rol: ciudadano solo las propias; técnico y admin ven el listado completo. El listado es paginado, ordenable y admite búsqueda por texto.

## Flow

```mermaid
sequenceDiagram
  participant Client
  participant IncidentController
  participant IncidentService
  participant IncidentRepository
  participant IncidentCategoryRepository

  Client->>IncidentController: GET /incidents?page&pageSize&sortBy&sortDir&search&categoryId
  IncidentController->>IncidentService: list(actor, filters)
  opt categoryId present
    IncidentService->>IncidentCategoryRepository: findById(categoryId)
  end
  alt CITIZEN
    IncidentService->>IncidentRepository: listByReporter(actorId, filters)
  else TECHNICIAN or ADMIN
    IncidentService->>IncidentRepository: list(filters)
  end
  IncidentRepository-->>IncidentService: PaginatedResult Incident
  IncidentService-->>IncidentController: PaginatedResult PublicIncident
  IncidentController-->>Client: 200 JSON paginado
```

## Ports & adapters
- **Driving:** `IncidentController`
- **Domain:** `IncidentService`
- **Driven:** `IncidentRepository`, `IncidentCategoryRepository`

## Query params
| Param | Default | Valores |
|-------|---------|---------|
| `page` | `1` | entero ≥ 1 |
| `pageSize` | `10` | entero 1–100 |
| `sortBy` | `createdAt` | `title`, `status`, `createdAt`, `category` |
| `sortDir` | `desc` | `asc`, `desc` |
| `search` | — | texto en título, descripción o dirección |
| `categoryId` | — | filtro por categoría existente |

## Response
```json
{
  "items": [ /* PublicIncident[] */ ],
  "total": 142,
  "page": 1,
  "pageSize": 10
}
```

## Errors
- `401` sin sesión
- `400` categoryId de filtro inválido
- `400` page, pageSize, sortBy o sortDir inválidos
