# Inventario comercial inicial previo a intervención (`Sección 7` y `Sección 13`)

## 1. Host, Git, WSL y unidad `D:`

- **Workspace:** `D:\Desarrollo\LumaesManager` (`D:` NTFS, `HealthStatus=Healthy`, `890.19 GB` libres, desbloqueada).
- **WSL 2 y Docker:** `docker-desktop` v2, Docker `29.10.2`, backend Linux `overlayfs`.
- **Git inicial:** rama `main`, `HEAD` en `49421b6`, `11/11` etiquetas históricas preservadas.

## 2. Contenedores `lumaescommercial` observados antes del arranque

Los `7` contenedores comerciales previos permanecían detenidos simultáneamente desde `2026-12-21T14:22:44Z` con `ExitCode=255`, `OOMKilled=False`, `RestartPolicy=no` y `ports={}`:

| Contenedor | ID corto inicial | Imagen inicial | Redes | Montajes principales |
|---|---|---|---|---|
| `lumaescommercial-postgres-1` | `4dd66e233a81` | `postgres:18-bookworm@sha256:e742a266...` | `data`, `inbox`, `paneldb` | `pgdata -> /var/lib/postgresql (rw)`, `pgkey -> /run/bootstrap (ro)` |
| `lumaescommercial-redis-1` | `0372e26f4c2c` | `redis:7.4-alpine@sha256:7f7d30b7...` | `cache` | `redisdata -> /data (rw)`, `rediskey -> /run/bootstrap (ro)` |
| `lumaescommercial-api-1` | `8018f7d22dd6` | `lumaescommercial:2a` (`2ca2b9f270df`) | `cache`, `callback`, `data`, `panel` | `apikey -> /run/secrets (ro)` |
| `lumaescommercial-web-1` | `6f3ce9f1a2b6` | `lumaescommercial:2a` (`2ca2b9f270df`) | `front`, `panel`, `paneldb` | `webkey -> /run/secrets (ro)` |
| `lumaescommercial-proxy-1` | `488aeadd8e8f` | `lumaescommercial:2a` (`2ca2b9f270df`) | `callback`, `edge`, `front`, `intake` | `proxykey -> /run/secrets (ro)` |
| `lumaescommercial-receiver-1` | `78ddaddac016` | `lumaescommercial:2a` (`2ca2b9f270df`) | `inbox`, `intake` | `receiverkey -> /run/secrets (ro)` |
| `lumaescommercial-connector-1` | `c3b9af4476b0` | `cloudflare/cloudflared@sha256:4955524a...` | `edge`, `tunnel_out` | `tunnelkey -> /run/secrets (ro)`, `tunnel.yml (ro)` |

## 3. Volúmenes y registros preservados

- **Volúmenes presentes (`10/10`):** `admin`, `apikey`, `pgdata`, `pgkey`, `proxykey`, `receiverkey`, `redisdata`, `rediskey`, `tunnelkey`, `webkey`.
- **`lumaescommercial_egresskey`:** inexistente (`no such volume`).
- **Logs previos:** guardados en scratch (`pg_prestart_logs.txt`) mostrando checkpoints limpios de PostgreSQL (`2026-12-20 21:01:40 UTC`), Redis listo (`20 Dec 2026 18:28:15`) y prechecks `connector` (`quic`, `pass`).
