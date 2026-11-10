# DigitalOcean y gestión del portfolio

Guía práctica para Dani: qué es cada cosa en DigitalOcean, cómo está montada la demo de Mailbox y cómo añadir más apps al portfolio.

Documento hermano: [portfolio-demo-plan.md](./portfolio-demo-plan.md) (plan de acceso controlado, Cloudflare, etc.).

---

## 1. Conceptos (en una frase)

| Término | Qué es | Analogía |
|---|---|---|
| **DigitalOcean** | Proveedor de servidores en la nube | El “alquiler” del PC remoto |
| **Project** | Carpeta para organizar recursos | `portfolio` agrupa tus demos |
| **Droplet** | Máquina virtual (solo nombre de DO) | Una “casa” / un VPS |
| **VPC** | Red privada en un datacenter | El “barrio” donde viven los Droplets |
| **IPv4 pública** | IP del Droplet (SSH; la app va por Tunnel, no por esta URL) | `142.93.141.154` |
| **IPv4 privada** | Dirección solo dentro del VPC | `10.110.0.2` (Mailbox ↔ otros recursos DO) |

**Droplet ≠ VPC.** Varios Droplets pueden compartir el mismo VPC. No hace falta un VPC nuevo por cada app.

En otros proveedores el Droplet se llama VPS, EC2, Cloud Server, etc. El concepto es el mismo.

---

## 2. Tu setup actual (Mailbox)

| Pieza | Valor |
|---|---|
| Project | `portfolio` |
| Droplet | `ubuntu-s-1vcpu-1gb-ams3` (1 vCPU, 1 GB RAM, AMS3) |
| VPC | `default-ams3` (`10.110.0.0/20`) |
| IP pública | `142.93.141.154` |
| IP privada | `10.110.0.2` |
| App en el servidor | `/opt/mailbox` (Docker Compose) |
| URL demo | **https://incidentsmailbox.danidm2.dev** (Cloudflare Access + Tunnel) |
| Coste aprox. | ~6 $/mes (+ IVA si aplica) |

### Qué hay instalado en el Droplet

- Ubuntu 24.04  
- Swap 2 GB (el plan de 1 GB va justo al construir imágenes)  
- Docker + Docker Compose  
- Contenedores: `db` (Postgres), `backend`, `frontend` (nginx); puertos solo en **127.0.0.1** (Compose)
- `cloudflared` (Tunnel) → `http://localhost:80`; DNS vía Cloudflare
- Firewall UFW: solo **22** (SSH); sin 80/443 públicos
- `.env` de demo en `/opt/mailbox/.env` (secretos distintos a tu PC; no está en Git; `FRONTEND_PORT=80`, `COOKIE_SECURE=true`, `VITE_SHOW_DEMO_CREDENTIALS=true`)

### Logins demo (seed)

Ver [README.md](../README.md). Ejemplos: `admin@admin.com` / `admin123`, `jefe@jefe.com` / `jefe123`, `ciudadano@ciudadano.com` / `ciudadano123`.

En el Droplet, con `VITE_SHOW_DEMO_CREDENTIALS=true` en `.env`, el login muestra un panel colapsable **Usuarios de prueba** (hay que **rebuild** del frontend tras añadir o cambiar la var: `docker compose up -d --build frontend`).

Sin `GROQ_API_KEY` en el servidor la app funciona; clasificar/reagrupar con IA no.

---

## 3. Pestañas del Droplet en la UI

La consola de DigitalOcean administra el **servidor**, no el código de Mailbox.

| Pestaña | Para qué sirve |
|---|---|
| **Overview** | Estado, coste, Web Console, Actions (apagar, reiniciar, destruir) |
| **Insights** | CPU, RAM, disco, red (si va lento o se queda sin memoria) |
| **Networking** | IPs, firewalls de DO, VPC |
| **Volumes** | Discos extra (ahora no hace falta) |
| **Backups & Snapshots** | Snapshot manual = respaldo de la demo (recomendado); Backups auto = otro producto más caro |
| **Activity** | Historial de acciones del Droplet |
| **Settings** | Nombre, tags; **Destroy** borra la máquina |

Para ver la app: el **navegador** → `https://incidentsmailbox.danidm2.dev` (Access).  
La IP del Droplet **no** debe servir la app. Logs/comandos: **SSH** o **Web Console**.

---

## 4. VPC (`default-ams3`)

Vista típica: IP Range `10.110.0.0/20`, 1 resource = tu Droplet.

| Pestaña VPC | Uso |
|---|---|
| **Resources** | Lista de Droplets (y otros) en esa red |
| **Peering / NAT** | Avanzado; no lo necesitas para el portfolio |
| **Settings** | Opciones del VPC |

**¿Otro Droplet = otro VPC?** No. Crea el Droplet en el mismo `default-ams3` (o en el project `portfolio`). Un VPC distinto solo tiene sentido para aislar entornos (p. ej. lab vs prod) o regiones distintas.

---

## 5. Conectarte por SSH

Desde tu PC (PowerShell), con la clave en `C:\Users\danie\.ssh\portfolioDaniDM2`:

```powershell
# Si el agente está activo y ya hiciste ssh-add:
ssh -i C:\Users\danie\.ssh\portfolioDaniDM2 root@142.93.141.154
```

Si tienes passphrase y el agente arrancado (hace falta PowerShell **como administrador** una vez para `Start-Service ssh-agent`):

```powershell
ssh-add C:\Users\danie\.ssh\portfolioDaniDM2
```

**Web Console** en Overview = terminal en el navegador (útil si SSH falla).

---

## 6. Comandos útiles en el servidor

```bash
cd /opt/mailbox

# Estado / logs
docker compose ps
docker compose logs -f backend
docker compose logs --tail 100 frontend

# Reiniciar (mismos contenedores)
docker compose restart

# Recargar tras cambiar .env
docker compose up -d

# Rebuild tras código nuevo
docker compose up -d --build

# Traer main + rebuild (si /opt/mailbox es un clone git)
bash scripts/deploy-droplet.sh

# Reset DB + seed (borra datos de demo)
docker compose exec backend npx prisma migrate reset --force

# Health (solo en el VPS; no expuesto a Internet)
curl -s http://127.0.0.1/api/health
```

URL pública: https://incidentsmailbox.danidm2.dev (tras Cloudflare Access).

### Reseed automático (cron)

En el Droplet hay un cron diario a las **04:00 UTC** que hace reset + seed:

```cron
0 4 * * * cd /opt/mailbox && /usr/bin/docker compose exec -T backend npx prisma migrate reset --force >> /var/log/mailbox-reseed.log 2>&1
```

Ver: `crontab -l` · Log: `/var/log/mailbox-reseed.log`

Con reseed diario **no hace falta** `pg_dump`: el estado bueno de la DB está en migraciones + seed del repo.

### Snapshot del Droplet (respaldo recomendado)

Guarda el disco entero: OS, Docker, `/opt/mailbox` (incl. `.env`), `cloudflared`, UFW, cron, etc. Sirve si rompes la máquina o la apagas meses con **Destroy**.

#### Crear snapshot

1. Panel DO → Droplet → **Backups & Snapshots** → **Take snapshot** (o *Take live snapshot*).
2. Nombre p. ej. `ubuntu-s-1vcpu-1gb-ams3-1792680456410`.
3. Espera a que termine (el Droplet puede ir un poco más lento mientras).
4. Repite tras cambios gordos (Tunnel, `.env`, resize) o ~1 vez al mes.

**Snapshots** = cobro por GB/mes del snapshot guardado.  
**Backups** automáticos de DO = otro producto (más caro, programado); para esta demo un snapshot manual basta.

#### Ahorrar: Destroy del Droplet (no del VPC)

El **VPC** casi no cuesta; no hace falta destruirlo. Para dejar de pagar el servidor:

1. Asegúrate de tener un **snapshot reciente** y que ha terminado (estado usable).
2. Droplet → **Destroy** (borra la máquina y su IP pública).
3. **No** borres el snapshot (si lo borras, no hay recuperación fácil).
4. Deja el project `portfolio` y el VPC `default-ams3`.

Tras Destroy pagas solo el almacenamiento del snapshot (y el dominio/Cloudflare por tu cuenta). La demo online no estará disponible hasta que recrees el Droplet.

**Power off** ahorra menos que Destroy y a veces sigue cobrando disco/IP; para “meses sin demo” usa Destroy + snapshot.

#### Recuperar desde snapshot

1. DO → **Images** → **Snapshots** (o desde el project) → snapshot `mailbox-demo-…`.
2. **More** → **Create Droplet**.
3. Misma región si puedes (**AMS3**), plan similar, VPC `default-ams3`, tu **SSH key**.
4. Create y espera a que arranque.

En la máquina nueva:

```bash
ssh -i C:\Users\danie\.ssh\portfolioDaniDM2 root@<NUEVA_IP>

cd /opt/mailbox
docker compose ps
systemctl status cloudflared
curl -s http://127.0.0.1/api/health
ufw status   # solo OpenSSH
```

Con **Cloudflare Tunnel** la URL `https://incidentsmailbox.danidm2.dev` no depende de la IP antigua: `cloudflared` debería reconectar solo (token/servicio van en el disco del snapshot).

Checklist post-recuperación:

| Qué | Acción |
|---|---|
| SSH / GitHub Actions | Actualiza `DROPLET_HOST` / comandos con la **IP nueva** |
| DNS A a la IP vieja | No debería usarse para la demo (CNAME → tunnel). Si queda algún A a la IP antigua, quítalo |
| Tunnel caído | Zero Trust → Tunnels → estado; si hace falta, reinstala con token nuevo |
| Access | Sin cambios (protege el hostname, no la IP) |
| App | Abre la URL → Access → login seed |

---

## 7. Cómo se desplegó Mailbox (resumen)

1. Crear Project `portfolio` + Droplet Ubuntu en AMS3.  
2. SSH con clave ed25519.  
3. Swap + instalar Docker.  
4. Subir código a `/opt/mailbox` (el repo GitHub es **privado**; no se pudo `git clone` sin credenciales → se subió un zip del árbol committed).  
5. Crear `.env` de demo (`FRONTEND_PORT=80`, `COOKIE_SECURE=true`) + UFW solo SSH.  
6. `docker compose up -d --build` + Cloudflare Tunnel (`cloudflared`) al frontend en localhost.

### Actualizar la app / deploy automático

Hay tres piezas (ya preparadas en código + servidor):

| Pieza | Para qué |
|---|---|
| **Deploy key** en GitHub (solo lectura) | El Droplet puede `git pull` del repo privado |
| **Clave SSH de Actions** | GitHub Actions entra al Droplet y ejecuta el deploy |
| **Workflow** [`.github/workflows/deploy-demo.yml`](../.github/workflows/deploy-demo.yml) | Al push/merge a `main` (o manual) → rebuild |

#### Paso 1 — Deploy key en GitHub (obligatorio una vez)

1. GitHub → repo **IncidentsMailbox** → **Settings** → **Deploy keys** → **Add deploy key**.  
2. Title: `mailbox-droplet-ro`.  
3. Key (pública del servidor):

```text
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIBdXhAvZSahOSEhu8XwnPrJ3fQoadeRpnxh8DFjGnz6N mailbox-droplet-github-ro
```

4. **No** marques “Allow write access” (solo lectura).  
5. Add key.

#### Paso 2 — Convertir `/opt/mailbox` a clone git (una vez, por SSH)

Tras el paso 1, en el Droplet:

```bash
# Sube el script si aún no está en el servidor (o pégalo desde el repo tras el primer pull manual).
# Si /opt/mailbox aún es el zip sin .git:
curl -fsSL -o /tmp/bootstrap-droplet-git.sh https://raw.githubusercontent.com/DaniDM2/IncidentsMailbox/main/scripts/bootstrap-droplet-git.sh
# Si raw falla (repo privado), cópialo por scp desde tu PC:
#   scp -i ~/.ssh/portfolioDaniDM2 scripts/bootstrap-droplet-git.sh root@142.93.141.154:/tmp/
chmod +x /tmp/bootstrap-droplet-git.sh
bash /tmp/bootstrap-droplet-git.sh
```

Eso guarda `.env`, clona `main`, restaura `.env` y hace `docker compose up -d --build`.

Deploy manual después:

```bash
cd /opt/mailbox
bash scripts/deploy-droplet.sh
```

#### Paso 3 — Secrets de GitHub Actions

GitHub → **Settings** → **Secrets and variables** → **Actions** → New repository secret:

| Secret | Valor |
|---|---|
| `DROPLET_HOST` | `142.93.141.154` |
| `DROPLET_USER` | `root` |
| `DROPLET_SSH_KEY` | Contenido **completo** de la clave **privada** `C:\Users\danie\.ssh\mailbox_actions_deploy` (incluye líneas `BEGIN`/`END`) |

En PowerShell para copiar la privada al portapapeles:

```powershell
Get-Content $env:USERPROFILE\.ssh\mailbox_actions_deploy -Raw | Set-Clipboard
```

La pública de Actions **ya está** en `authorized_keys` del Droplet.

#### Paso 4 — Activar el workflow

1. Mergea a `main` este cambio (workflow + scripts), **o** dispara **Actions → Deploy demo → Run workflow**.  
2. Cada push a `main` volverá a desplegar la demo.

No uses tu clave personal con passphrase en Actions. La clave `mailbox_actions_deploy` no tiene passphrase y solo sirve para este Droplet.

---

## 8. Añadir otra app al portfolio

### Opción A — Otro Droplet (recomendado si la app es pesada)

1. Project `portfolio` → Create → Droplet (mismo AMS3 / VPC `default-ams3`).  
2. Nombre claro: `otra-app-demo`.  
3. Misma idea: Docker, dominio o IP, firewall.  
4. Coste: otro ~6 $/mes (o el plan que elijas).

### Opción B — Misma máquina (ahorro)

1. Segundo directorio en el Droplet (`/opt/otra-app`).  
2. Otro `docker compose`, puertos distintos **o** un reverse proxy (Caddy/nginx) con dos dominios.  
3. Ojo: **1 GB de RAM** se queda corto con dos stacks; puede hacer falta subir de plan.

### ¿Desde la pantalla del VPC?

Puedes usar **New Droplet** ahí; quedará en esa red. También puedes crearlo desde el menú general y asignar el mismo VPC. Da igual.

---

## 9. Cloudflare Access (invitados y aprobación)

La demo pública es `https://incidentsmailbox.danidm2.dev`, protegida por **Zero Trust → Access** (detalle del plan en [portfolio-demo-plan.md](./portfolio-demo-plan.md)).

### Políticas de la app `incidentsmailbox`

| Política | Quién | Comportamiento |
|---|---|---|
| **Allow owner** | Tu email (`daniel17ochoa@gmail.com`) | Entras sin pedir aprobación (IdP Cloudflare o OTP) |
| **Allow guests** | Everyone / emails invitados | OTP + justificación + **temporary auth** (tú apruebas por mail) |

Flujo del invitado: abre la URL → email + PIN → justificación → tú recibes *Access requested to incidentsmailbox* → **Review access request** → eliges duración (máx. 24 h) → entra a Mailbox → login seed del README.

### App Launcher (obligatorio para aprobar)

Cloudflare exige que el **aprobador** esté autenticado en Access. Si no tienes sesión activa al pulsar *Review access request*, Access comprueba la política del **App Launcher**. Si el App Launcher no tiene política → error:

> Configuration error — The App Launcher is not configured for your organization.

No es un fallo del email del invitado: es la configuración de Zero Trust. Doc oficial: [Temporary authentication](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/temporary-auth/) (nota sobre App Launcher).

**Configurar una vez:**

1. Zero Trust → **Access controls** → **Access settings** → **Manage your App Launcher**.  
2. En políticas: añade **Allow owner** (no uses *Allow guests*: tiene temp auth y abriría el launcher a cualquiera).  
3. Guarda. Dominio típico: `royal-dust-848d.cloudflareaccess.com`.

**Si el enlace del mail falla otra vez:** ábrelo en el navegador normal (no la vista in-app de Gmail/WhatsApp), o entra antes a la demo como owner para tener sesión Access y reintenta.

### Checklist portfolio / seguridad

1. Dominio + Access + Tunnel ✅ (`incidentsmailbox.danidm2.dev`).  
2. **App Launcher** con política *Allow owner* ✅ (necesario para aprobar invitados).  
3. `COOKIE_SECURE=true` en el Droplet ✅.  
4. Opcional: `GROQ_API_KEY` en `/opt/mailbox/.env` y rebuild/restart compose.  
5. No subir `.env` ni claves SSH al repo.  
6. Aviso en portfolio: “Demo, datos ficticios, no servicio oficial del ayuntamiento”.


---

## 10. Costes y apagar para ahorrar

- Droplet encendido ≈ **6 $/mes** (plan actual).  
- **VPC**: no lo destruyas para ahorrar; el ahorro real es el Droplet.  
- **Power off**: ahorra algo de compute; a veces siguen cargos de disco/IP.  
- **Destroy + snapshot** (recomendado si apagas meses): dejas de pagar el Droplet; pagas solo el snapshot; recuperas con *Create Droplet from snapshot* (sección arriba).  
- **Snapshot** manual = preferible a Backups automáticos de DO para esta demo.  
- Managed Database de DO = no lo uses (Postgres ya va en Docker).

---

## 11. Flujo mental diario

```text
¿La app responde?
  → https://incidentsmailbox.danidm2.dev (Access)
  → En el VPS: curl -s http://127.0.0.1/api/health
  → La IP pública NO debe servir la app

¿Contenedores mal?
  → SSH → cd /opt/mailbox → docker compose ps / logs

¿Tunnel mal?
  → systemctl status cloudflared · dashboard Zero Trust → Tunnels
  en el droplet VM -> sudo systemctl restart cloudflared

¿*Review access request* → "App Launcher is not configured"?
  → Zero Trust → Access settings → App Launcher → política Allow owner
  → Abrir el enlace en navegador (no in-app mail); o sesión Access activa

¿Servidor caído / sin IP?
  → Panel DO → Overview (Active?) + Networking
  → Si hay que recrear: Droplet from snapshot

¿Otra demo nueva?
  → Mismo project portfolio + mismo VPC (otro Droplet o misma máquina)
```

---

## 12. Glosario rápido

- **SSH key**: cerradura (pública en DO) + llave (privada en tu PC).  
- **Passphrase**: contraseña extra de la clave privada; `ssh-add` evita pedirla cada vez.  
- **Docker Compose**: varios contenedores (web, API, DB) definidos en un YAML.  
- **Seed**: datos de demo al arrancar/resetear la DB.  
- **UFW**: firewall dentro de Ubuntu (puertos abiertos en la máquina).  
- **App Launcher**: portal Access (`*.cloudflareaccess.com`); su política hace falta para autenticar al aprobador de temporary auth.
