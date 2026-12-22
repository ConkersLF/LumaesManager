# Inventario comercial inicial no destructivo (`lumaescommercial`, Sección 11)

## 1. Entorno host comprobado

- **Unidad `D:`:** `NTFS`, `Fixed`, `HealthStatus=Healthy`, `890.21 GB` libres (desbloqueada).
- **WSL 2 y Docker Desktop:** `docker-desktop` v2, Docker `29.10.2`, backend Linux (`overlayfs`).

## 2. Contenedores `lumaescommercial` observados (sin arrancar ni alterar)

Todos los `7` contenedores terminaron simultáneamente en `2026-12-21T14:22:44Z` con `ExitCode=255`, `OOMKilled=False` y `RestartPolicy=no`, patrón consistente con detención del host Docker Desktop y **no** indicativo de fallo interno de datos:

| Contenedor | ID corto | Imagen efectiva | Exit / OOM / Restart | Redes | Montajes clave |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `lumaescommercial-postgres-1` | `4dd66e233a81` | `postgres:18-bookworm@sha256:e742a266...` | `255` / `False` / `no` | `data`, `inbox`, `paneldb` | `lumaescommercial_pgdata -> /var/lib/postgresql (rw)`, `lumaescommercial_pgkey -> /run/bootstrap (ro)` |
| `lumaescommercial-redis-1` | `0372e26f4c2c` | `redis:7.4-alpine@sha256:7f7d30b7...` | `255` / `False` / `no` | `cache` | `lumaescommercial_redisdata -> /data (rw)`, `lumaescommercial_rediskey -> /run/bootstrap (ro)` |
| `lumaescommercial-api-1` | `8018f7d22dd6` | `lumaescommercial:2a` (`sha256:2ca2b9f2...`) | `255` / `False` / `no` | `cache`, `callback`, `data`, `panel` | `lumaescommercial_apikey -> /run/secrets (ro)` |
| `lumaescommercial-web-1` | `6f3ce9f1a2b6` | `lumaescommercial:2a` (`sha256:2ca2b9f2...`) | `255` / `False` / `no` | `front`, `panel`, `paneldb` | `lumaescommercial_webkey -> /run/secrets (ro)` |
| `lumaescommercial-proxy-1` | `488aeadd8e8f` | `lumaescommercial:2a` (`sha256:2ca2b9f2...`) | `255` / `False` / `no` | `callback`, `edge`, `front`, `intake` | `lumaescommercial_proxykey -> /run/secrets (ro)` |
| `lumaescommercial-receiver-1` | `78ddaddac016` | `lumaescommercial:2a` (`sha256:2ca2b9f2...`) | `255` / `False` / `no` | `inbox`, `intake` | `lumaescommercial_receiverkey -> /run/secrets (ro)` |
| `lumaescommercial-connector-1` | `c3b9af4476b0` | `cloudflare/cloudflared@sha256:4955524a...` | `255` / `False` / `no` | `edge`, `tunnel_out` | `lumaescommercial_tunnelkey -> /run/secrets (ro)`, `tunnel.yml -> /etc/cloudflared/config.yml (ro)` |

## 3. Volúmenes existentes y logs saneados

- **Volúmenes presentes (`10/10` intactos):** `lumaescommercial_admin`, `lumaescommercial_apikey`, `lumaescommercial_pgdata`, `lumaescommercial_pgkey`, `lumaescommercial_proxykey`, `lumaescommercial_receiverkey`, `lumaescommercial_redisdata`, `lumaescommercial_rediskey`, `lumaescommercial_tunnelkey`, `lumaescommercial_webkey`.
- **Volumen `lumaescommercial_egresskey`:** Inexistente (`no such volume`), coherente con `egress` todavía no aprovisionado.
- **Logs saneados recientes:**
  - `postgres-1`: `database system is ready to accept connections` (`2026-12-20 18:28:07 UTC`) y checkpoints regulares completos sin errores hasta `2026-12-20 21:01:40 UTC` (`lsn=0/25DFE28`).
  - `redis-1`: `Server initialized / Ready to accept connections tcp` (`20 Dec 2026 18:28:15`).
  - `connector-1`: precheck `DNS`, `UDP/QUIC` y `TCP/HTTP2` hacia Cloudflare en `pass`, protocolo sugerido `quic` (`2026-12-20T18:39:15Z`).
  - `api-1`, `web-1`, `proxy-1`, `receiver-1`: sin errores emitidos en sus últimos registros.
