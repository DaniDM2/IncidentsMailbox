# Mailbox

Buzón ciudadano — scaffold con arquitectura hexagonal.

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

## Auth

- `POST /api/auth/login` — `{ email, password }` → cookie `mailbox_token` + usuario
- `POST /api/auth/logout` — borra la cookie
- `GET /api/auth/me` — sesión actual (requiere cookie)

Usuarios de ejemplo (tras `npx prisma db seed`):

| Email | Password | Rol |
|---|---|---|
| `ciudadano@mailbox.local` | `ciudadano123` | CITIZEN |
| `tecnico@mailbox.local` | `tecnico123` | TECHNICIAN |
| `admin@mailbox.local` | `admin123` | ADMIN |
