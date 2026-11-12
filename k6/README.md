# Prueba de carga (k6)

Mide **sesiones concurrentes** (VUs con think time), no requests por segundo. Mix ~90 % ciudadano / ~10 % staff, mismo camino que el browser (nginx → API). No llama a geocode, clasificar, reagrupar ni crea incidencias.

Umbrales por defecto: errores < 1 %, p95 ciudadano < 500 ms, p95 staff < 800 ms. Si fallan, ese pico ya no es “útil”.

## Instalar k6

Windows (PowerShell):

```powershell
winget install GrafanaLabs.k6
```

Ubuntu (Droplet):

```bash
sudo gpg -k
sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys 2565D78E18A22B04
echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
sudo apt-get update
sudo apt-get install k6
```

Comprueba: `k6 version`.

## Variables

| Variable | Default | Uso |
|---|---|---|
| `BASE_URL` | `http://127.0.0.1:5173` | Origen de la app (nginx). Sin barra final. |
| `CITIZEN_VUS` | `18` | Sesiones ciudadanas en el pico |
| `STAFF_VUS` | `2` | Sesiones staff en el pico |
| `HOLD` | `2m` | Tiempo en el pico |
| `RAMP` | `30s` | Subida hasta el pico |

El login se hace **una vez por VU**. La cookie `mailbox_token` se reenvía a mano (hace falta en el Droplet: `COOKIE_SECURE=true` y el test va por HTTP a localhost).

## Local

Compose arriba (`http://localhost:5173`). En otra terminal, `docker stats`.

Smoke (~2 sesiones, 20 s en pico):

```powershell
cd C:\Programming\Mailbox
k6 run -e BASE_URL=http://127.0.0.1:5173 -e CITIZEN_VUS=1 -e STAFF_VUS=1 -e HOLD=20s -e RAMP=5s .\k6\load.js
```

Carga (20 sesiones = 18+2):

```powershell
k6 run -e BASE_URL=http://127.0.0.1:5173 .\k6\load.js
```

Buscar techo (sube `CITIZEN_VUS` / `STAFF_VUS` en ~90/10: 9+1, 18+2, 36+4…):

```powershell
k6 run -e BASE_URL=http://127.0.0.1:5173 -e CITIZEN_VUS=36 -e STAFF_VUS=4 -e HOLD=1m .\k6\load.js
```

## Droplet

No uses `https://incidentsmailbox.danidm2.dev` (Cloudflare Access). k6 corre **en el VPS** contra `http://127.0.0.1`.

Desde el PC (clave en `C:\Users\danie\.ssh\portfolioDaniDM2`):

```powershell
scp -i C:\Users\danie\.ssh\portfolioDaniDM2 .\k6\load.js root@142.93.141.154:/tmp/mailbox-load.js
ssh -i C:\Users\danie\.ssh\portfolioDaniDM2 root@142.93.141.154
```

En el servidor, otra sesión SSH para métricas:

```bash
docker stats
free -h
```

Corridas (desde `/tmp` o donde copiaste el script):

```bash
# smoke
k6 run -e BASE_URL=http://127.0.0.1 -e CITIZEN_VUS=1 -e STAFF_VUS=1 -e HOLD=20s -e RAMP=5s /tmp/mailbox-load.js

# 10 → 20 → 150 → 200 (90/10) hasta que p95 se dispare, haya 5xx, o la RAM/swap se coman el 1 GB
k6 run -e BASE_URL=http://127.0.0.1 -e CITIZEN_VUS=9 -e STAFF_VUS=1 -e HOLD=1m /tmp/mailbox-load.js
k6 run -e BASE_URL=http://127.0.0.1 -e CITIZEN_VUS=18 -e STAFF_VUS=2 -e HOLD=1m /tmp/mailbox-load.js
k6 run -e BASE_URL=http://127.0.0.1 -e CITIZEN_VUS=135 -e STAFF_VUS=15 -e HOLD=1m /tmp/mailbox-load.js
k6 run -e BASE_URL=http://127.0.0.1 -e CITIZEN_VUS=180 -e STAFF_VUS=20 -e HOLD=1m /tmp/mailbox-load.js
```

Si la demo queda mal: `cd /opt/mailbox && docker compose restart`. Si la DB se queda rara: `docker compose exec backend npx prisma migrate reset --force`.

k6 en el mismo 1 vCPU **compite** con Node: el techo real de la app (k6 en otro sitio) es un poco más alto.

## Cómo leer el resumen

El pico `CITIZEN_VUS + STAFF_VUS` son **personas usando la app a la vez** (think time incluido). El último N con umbrales en verde es el techo útil. Login (`role:auth`) no entra en los p95 de rol; a picos altos el ramp de bcrypt en 1 vCPU sí ensucia el p95 global.

## Resultados (2026-11-12)

Mix 90/10, seed actual (~25 incidencias), umbrales p95 ciudadano < 500 ms / staff < 800 ms, 0 % errores salvo donde se indica.

| Entorno | Pico (ciudadano+staff) | p95 ciudadano | p95 staff | Notas |
|---|---|---|---|---|
| Local (Compose, PC) | 200 (180+20) | 40 ms | 45 ms | Backend hasta ~220 % CPU (varios cores). RAM app ~180 MiB. |
| Droplet 1 vCPU / 1 GB | 150 (135+15) | 77 ms | 71 ms | Último pico **útil**. Backend hasta ~85 % CPU. |
| Droplet | 200 (180+20) | **633 ms** (falla) | 530 ms | 0 % errores; cola en 1 vCPU (medianas ~20 ms). |

Con este dataset el cuello es **CPU**, no RAM de Postgres/Node (~86 MiB backend + ~22 MiB DB). No es un ayuntamiento con miles de filas.
