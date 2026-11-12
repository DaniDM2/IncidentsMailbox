# IncidentsMailbox MdE

Buzón ciudadano de incidencias para Miranda de Ebro. Ciudadanos reportan; técnicos y administración clasifican, agrupan y gestionan.

## Requisitos

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (camino recomendado), **o**
- Node.js 20+ y Docker solo para PostgreSQL (desarrollo local)

## Arranque rápido (Docker)

```bash
cp .env.example .env
# Opcional: pon tu GROQ_API_KEY en .env para clasificar / reagrupar con IA
docker compose up --build
```

| Servicio | URL |
|---|---|
| App | http://localhost:5173 |
| API health | http://localhost:3000/api/health |

El seed corre al arrancar el backend. Tras cambiar código: `docker compose up --build` (reiniciar el contenedor no basta).

### Logins demo

| Email | Password | Rol |
|---|---|---|
| `ciudadano@ciudadano.com` | `ciudadano123` | CITIZEN |
| `tecnico@tecnico.com` | `tecnico123` | TECHNICIAN |
| `jefe@jefe.com` | `jefe123` | TECH_LEAD |
| `admin@admin.com` | `admin123` | ADMIN |

Hay más ciudadanos (`maria.garcia@…`, etc.) con la misma password `ciudadano123`.

Prueba rápida con IA (hace falta `GROQ_API_KEY`): login como jefe/admin → clasificar incidencias sin categoría → «Reagrupar con IA».

### Resetear la base de datos

Vaciar todo y volver a sembrar (con el stack arriba):

```bash
docker compose exec backend npx prisma migrate reset --force
```

O borrar volúmenes y levantar de cero:

```bash
docker compose down -v
docker compose up --build
```

Solo reseedea sin vaciar datos ajenos al seed:

```bash
docker compose exec backend npx prisma db seed
```

`docker compose down -v` también borra adjuntos en el volumen `uploads_data`.

## Desarrollo local (sin contenedor de app)

1. Postgres: `docker compose up db -d`
2. Backend:

```bash
cd backend
cp ../.env.example ../.env   # si aún no existe
npm install
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

3. Frontend:

```bash
cd frontend
npm install
npm run dev
```

Vite hace proxy de `/api` → `http://localhost:3000`.

## Stack y estructura

- **Backend:** Node.js, Express, TypeScript, Prisma, PostgreSQL (arquitectura hexagonal)
- **Frontend:** React, TypeScript, Vite, Tailwind CSS
- **IA (opcional):** Groq vía LangChain (`GROQ_API_KEY` / `GROQ_MODEL` en `.env`)

```text
backend/src/
  domain/          # entidades, puertos, casos de uso
  application/     # controladores (driving)
  infrastructure/  # Prisma, Express, Groq, Nominatim (driven)
frontend/src/
  pages/ components/ hooks/ services/
```

## Opcional: IA (Groq)

Sin API key la app funciona; clasificar/reagrupar con IA responde 503.

- Variable: `GROQ_API_KEY` (y opcionalmente `GROQ_MODEL`, default `qwen/qwen3.8-27b`)
- Listar modelos de tu key: [`backend/src/infrastructure/llm/groq.http`](backend/src/infrastructure/llm/groq.http) (extensión REST Client)
- Ping en la app: `GET /api/ai/ping` (usuario elevado + cookie)

## Health

`GET /api/health` → `{ status, database }`. Si PostgreSQL falla: HTTP `503`.

## Prueba de carga (k6)

Sesiones concurrentes (mix ciudadano/staff) en local y en el Droplet: [k6/README.md](k6/README.md).
