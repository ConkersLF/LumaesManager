# Restricciones de red y separación de conectividad vs autorización

## 1. Topología de redes (`compose.commercial.egress.yaml` + `windows`)

| Red | Tipo | Servicios conectados | Subred Windows | Propósito |
|---|---|---|---|---|
| `edge` | `internal: true` (en `windows` + base) | `proxy`, `connector` | `10.247.145.0/28` | Tráfico entrante desde `cloudflared` hacia `proxy:8443` |
| `front` | `internal: true` | `proxy`, `web` | `10.247.145.16/28` | Panel HTTPS interno |
| `intake` | `internal: true` | `proxy`, `receiver` | `10.247.145.32/28` | Ingreso webhooks a `receiver:8443` |
| `callback` | `internal: true` | `proxy`, `api` | `10.247.145.48/28` | `/auth/mercadolibre/prepare` y `/callback` |
| `panel` | `internal: true` | `web`, `api` | `10.247.145.64/28` | Llamadas `/internal/oauth/*` con mTLS |
| `data` | `internal: true` | `postgres`, `api`, `migrate`, `egress` | `10.247.145.80/28` | Acceso DB aislado por rol (`oauth` / `egress_mediator`) |
| `inbox` | `internal: true` | `postgres`, `receiver` | `10.247.145.96/28` | Persistencia `preserve()` por rol `intake` |
| `cache` | `internal: true` | `redis`, `api` | `10.247.145.112/28` | `flow:*` / `prepare:*` TTL en Redis |
| `paneldb` | `internal: true` | `postgres`, `web` | `10.247.145.128/28` | Sesiones `OWNER` y estado UI por rol `panel` |
| `tunnel_out` | `internal: false` | `connector` | `10.247.145.144/28` | Salida exclusiva del túnel Cloudflare |
| `egress_net` | `internal: true` | `api`, `egress` | `10.247.145.160/28` | Enlace mTLS privado `api -> https://egress:8443` |
| `egress_wan` | `internal: false` | **`egress` únicamente** | `10.247.145.176/28` | Salida exclusiva del mediador hacia Internet |

## 2. Distinción entre conectividad de red (A) y autorización de egreso (B)

- **A. Nivel de red (`egress_wan`):** otorga ruta TCP/DNS saliente únicamente al contenedor `egress`, manteniendo a `api`, `web`, `receiver`, `postgres` y `redis` sin acceso directo a Internet (`internal: true`). Docker bridge no aplica filtrado L7 por nombre de dominio HTTP/TLS por sí solo; por ello, tener `egress_wan` **no** equivale a una política restrictiva de aplicación.
- **B. Nivel de proceso mediador (`egress.cjs` + PostgreSQL):**
  - Verificación TLS estricta del sistema (`NODE` / `ca-certificates` del sistema, **sin** `rejectUnauthorized: false` ni CAs sintéticas en producción).
  - Origen exacto `https://api.mercadolibre.com` (`port 443`, `servername = api.mercadolibre.com`, sin literales IP).
  - Anclaje DNS + filtro `isPublicIp` sobre todas las direcciones devueltas por el resolver antes de abrir conexión TCP.
  - Descarte de respuestas `3xx` (`redirect_denied`).
  - Exigencia doble de `ML_MODE=AUTORIZACION_PUNTUAL` en proceso + estado en PostgreSQL (`installation.mode='AUTORIZACION_PUNTUAL' AND NOT stopped`) + fila activa en `auth_windows` consumida atómicamente por `consume_egress_call`.

## 3. Prevención de evasión y ausencia de proxies genéricos

- `api` no monta rutas directas ni proxies genéricos HTTP/SOCKS hacia Internet; su único camino de salida comercial es `EGRESS_URL=https://egress:8443` (verificado en código de arranque en modo real `allowRealPunctualAuth`).
- `egress` no expone ningún proxy `CONNECT`/forward genérico: únicamente acepta `POST /mediate` JSON autenticado con certificado mTLS de `api` y verifica host, ruta, método, parámetros y presupuesto en PostgreSQL.
