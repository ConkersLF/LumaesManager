# F10.2B.2A · Docker Compose comercial

Archivo definitivo: [compose.commercial.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.yaml), proyecto `lumaescommercial`.

## Justificación de ubicación y perfiles

Se mantiene en `infrastructure/docker/compose.commercial.yaml` junto a las demás composiciones por entorno (`compose.testing.yaml`, `compose.oauth.yaml`, `compose.vault.yaml`, `compose.inbox.yaml`, `compose.audit.yaml`), separando el ciclo de vida comercial de `compose.yaml` (desarrollo local).

Perfiles explícitos:
- `install`: `provision` (`network_mode: none`, `user: 0:0`, `cap_drop: [ALL]`, `cap_add: [CHOWN,FOWNER,DAC_OVERRIDE]`), `migrate`, `postgres`.
- `prepare`: `postgres`, `redis`, `api`, `web`, `receiver`, `proxy` (`APP_ENV=commercial`, `ML_MODE=PREPARACION`).
- `future`: `connector` (`cloudflare/cloudflared@sha256:4955524aeaa379e154023d5a027c250f7b35041a2e7e950cf13f144bc9b9c5ba`, `network_mode: none`, `entrypoint: ["cloudflared","--version"]`, deshabilitado por defecto).

## Portabilidad Linux y validación Windows

- Cero rutas absolutas de Windows en el manifiesto (únicamente montaje relativo `../commercial/tunnel.yml` en perfil `future`).
- Cero variables de entorno heredadas de `.env` local.
- Validado en Docker Desktop Linux engine (`node:24-bookworm-slim`, `postgres:18-bookworm`, `redis:7.4-alpine`, todos por digest `@sha256:...`).

## Requisitos mínimos de servidor y operación

- **Arquitectura CPU:** `x86_64` (`amd64`, verificado) o `arm64` construyendo `lumaescommercial:2a` en el host destino.
- **Software:** Linux LTS reciente, Docker Engine >= 26, Docker Compose v2 con soporte de perfiles, `pids_limit` y `read_only`.
- **Recursos mínimos:** 2 vCPU, 4 GB RAM (límite por servicio Node `mem_limit: 256m`, `pids_limit: 96`; Redis `maxmemory 64mb`), 20 GB SSD cifrado en disco del host con margen para WAL y backups externos.
- **Permisos y directorios:** árbol del repositorio propiedad de usuario administrador, secretos externos en almacenamiento cifrado del host (`0700`/`0400`) y volúmenes propios `lumaescommercial_*`.
