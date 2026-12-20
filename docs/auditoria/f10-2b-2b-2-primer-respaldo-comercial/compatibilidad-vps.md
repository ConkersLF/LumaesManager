# Compatibilidad del respaldo y migración posterior al VPS Linux

## Objetivo técnico posterior (sin contratar ni desplegar en esta fase)

- **Host previsto**: VPS independiente x86-64 (`4 vCPU`, `8 GB RAM`, `100 GB NVMe`, Ubuntu Server 24.04 LTS, Docker Engine + Docker Compose v2, Cloudflare Tunnel y copias externas cifradas).

## 1. Portabilidad del formato `.box` Windows <-> Linux

- **Sin rutas de Windows ni dependencias del host**: `admin.cjs backup` serializa exclusivamente JSON UTF-8 con tablas PostgreSQL, metadatos `manifest`, UUIDs/checksums, `vault_keys` y `pkce`, cifrado en ASCII puro `v1.<iv>.<body>.<tag>` con `AES-256-GCM`.
- El mismo `.box` exportado por `scripts/commercial-backup.ps1` en Windows puede verificarse o restaurarse directamente en Ubuntu Server mediante `infrastructure/commercial/operator.py` (`verify` o `rehydrate <ruta_absoluta_box>`) y viceversa.
- Probado en la práctica: todos los archivos `.box` generados desde PowerShell 5.1 en Windows se procesaron dentro de contenedores Linux (`node:24-bookworm-slim` + `postgres:18-bookworm`) sin conversión manual de formatos ni saltos de línea.

## 2. Dependencias requeridas en Ubuntu Server 24.04 LTS

| Componente | Requisito para restaurar el respaldo comercial | Observación |
|---|---|---|
| Docker Engine + Docker Compose Plugin (`docker compose`) | Construcción de `lumaescommercial:2a` y ejecución de `infrastructure/docker/compose.commercial.yaml` | **No** usar `compose.commercial.windows.yaml` en VPS salvo colisión de subred local; los límites de red del VPS corresponden al manifiesto base Linux |
| Python 3 + OpenSSL (o contenedor `lumaescommercial:2a`) | Ejecutar `python3 infrastructure/commercial/operator.py rehydrate /ruta/externa/respaldo.box [--defer-client]` | `operator.py` usa `getpass` + `os.umask(0o077)` + `stdin` UTF-8 sin BOM |
| Imágenes base `node:24-bookworm-slim`, `postgres:18-bookworm`, `redis:7.4-alpine`, `cloudflare/cloudflared` (por digest fijado) | Reproducir exactamente el entorno comercial | Pines SHA-256 fijados en `compose.commercial.yaml` y `infrastructure/commercial/Dockerfile` |
| Custodia de respaldo y clave fuera del VPS | Almacenamiento externo cifrado (p. ej. repositorio/objeto remoto cifrado + gestor de claves separado) | En la futura migración A -> B deberá aplicarse primero `EmergencyStop` y bajada definitiva en Windows antes de levantar el túnel en Linux |

## 3. Regla estricta de exclusividad en la futura migración

- Nunca mantener conectados simultáneamente el túnel Windows (`Alternativa A`) y el futuro VPS (`Alternativa B`) con la misma identidad de aplicación y respaldo.
- `Client Secret` (cuando aplique) y `tunnel.json` no viajan dentro del `.box`; en el VPS deberán aprovisionarse o instalarse explícitamente según corresponda a la fase autorizada.
