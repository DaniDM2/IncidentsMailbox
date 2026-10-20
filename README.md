# Mailbox

Buzón ciudadano incidencias — scaffold con arquitectura hexagonal.

## Stack

- Backend: Node.js, Express, TypeScript, Prisma, PostgreSQL
- Frontend: React, TypeScript, Vite, Tailwind CSS
- Infra: Docker Compose

## Estructura

```text
backend/src/
  domain/          # entidades, puertos, casos de uso
  application/     # controladores (driving)
  infrastructure/  # Prisma, Express (driven)
frontend/src/
  pages/ components/ hooks/ services/
```

## Arranque con Docker

```bash
cp .env.example .env
docker compose up --build
```

- Frontend: http://localhost:5173
- Backend health: http://localhost:3000/api/health

El seed se ejecuta automáticamente al arrancar el contenedor del backend. Si necesitas recargarlo manualmente (por ejemplo, tras borrar la base de datos o añadir nuevos datos al seeder):

```bash
docker compose exec backend npx prisma db seed
```

Tras cambiar código, hace falta **reconstruir** las imágenes (`docker compose up --build`). Reiniciar los contenedores en Docker Desktop solo vuelve a arrancar las imágenes ya construidas y **no** incorpora cambios del código.

Los adjuntos de incidencias se guardan en el volumen Docker `uploads_data` (montado en `UPLOAD_DIR=/app/uploads` del backend). Si ejecutas `docker compose down -v`, se borran junto con la base de datos.

## Desarrollo local

1. Levanta solo Postgres:

```bash
docker compose up db -d
```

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

Vite hace proxy de `/api` hacia `http://localhost:3000`.

## Health check

`GET /api/health` responde `{ status, database }`. Si PostgreSQL no responde, el status HTTP es `503`.

## Probar Groq (modelos disponibles)

[`backend/src/infrastructure/llm/groq.http`](backend/src/infrastructure/llm/groq.http) lista los modelos activos de tu API key. No forma parte de la app: Cursor llama directo a Groq.

1. Extensión [REST Client](https://marketplace.visualstudio.com/items?itemName=humao.rest-client) (recomendada en `.vscode/extensions.json`).
2. `GROQ_API_KEY` en `.env` (raíz del repo).
3. Abre el archivo y pulsa **Send Request**.

La respuesta incluye ids como `qwen/qwen3.8-27b`. Ese valor debe coincidir con `GROQ_MODEL` (default de la app). Whisper, TTS y Prompt Guard no sirven para chat/clasificación.

Ping real de LangChain en la app: `GET /api/ai/ping` (admin + cookie).

## Auth

- `POST /api/auth/login` — `{ email, password }` → cookie `mailbox_token` + usuario
- `POST /api/auth/logout` — borra la cookie
- `GET /api/auth/me` — sesión actual (requiere cookie)

Usuarios de ejemplo (tras `npx prisma db seed`):

| Email | Password | Rol |
|---|---|---|
| `ciudadano@ciudadano.com` | `ciudadano123` | CITIZEN |
| `maria.garcia@ciudadano.com` | `ciudadano123` | CITIZEN |
| `juan.perez@ciudadano.com` | `ciudadano123` | CITIZEN |
| `ana.martinez@ciudadano.com` | `ciudadano123` | CITIZEN |
| `carlos.lopez@ciudadano.com` | `ciudadano123` | CITIZEN |
| `lucia.fernandez@ciudadano.com` | `ciudadano123` | CITIZEN |
| `tecnico@tecnico.com` | `tecnico123` | TECHNICIAN |
| `jefe@jefe.com` | `jefe123` | TECH_LEAD |
| `admin@admin.com` | `admin123` | ADMIN |

El seed planta incidencias reales de Miranda de Ebro (direcciones hardcodeadas), varias sin clasificar y grupos listos para reagrupar con IA (sin crear clusters). Prueba manual sugerida: login `jefe@jefe.com` → clasificar sin categoría → «Reagrupar con IA».
