# Auditoría centralizada de consumo API (`api_audit`)

## 1. Esquema e invariantes de saneamiento

Tabla `public.api_audit` ([`schema.sql`](../../../infrastructure/commercial/schema.sql)):

- Columnas: `id`, `at`, `operation`, `method` (`GET`/`POST`), `normalized_path`, `duration_ms`, `http_status`, `block_reason`, `component`, `correlation_id`, `attempt`.
- **Saneamiento estricto (`sanitizeAuditEntry` y `egress.cjs`):**
  - Se elimina cualquier query string antes de registrar `normalized_path` (máximo 128 caracteres).
  - **Nunca** se persisten `access_token`, `refresh_token`, `client_secret`, `code` OAuth, `code_verifier`, cabeceras `Authorization`, cookies ni cuerpos de conversación.

## 2. Distinción entre bloqueo previo al egreso y respuesta externa

| Evento | `http_status` | `block_reason` | Significado |
|---|---|---|---|
| `POST /oauth/token` enviado a ML (`200`, `400`, `401`, etc.) | Código HTTP real (`200`, `401`, `403`, `429`, `503`) | `NULL` | La solicitud salió por TLS hacia el proveedor externo |
| Bloqueo por modo (`PREPARACION` / `DESHABILITADO`) | `NULL` | `'mode_blocked'` / `'stop_active'` | Denegada antes de abrir socket externo |
| Rechazo de política (`refresh_token`, host, ruta, IP, query) | `NULL` | `'refresh_blocked'`, `'host_denied'`, `'route_denied'`, `'ip_literal_denied'`, `'private_ip_denied'`, `'query_denied'` | Denegada antes de abrir socket externo |
| Ventana inexistente, expirada o agotada (`consume_egress_call`) | `NULL` | `'window_missing'`, `'grant_expired'`, `'window_inactive'`, `'window_call_limit'` | Denegada en control DB previo al socket |
| Respuesta `3xx` o exceso de tamaño / timeout | `NULL` | `'redirect_denied'`, `'response_oversize'`, `'upstream_timeout'` | Abortada durante la recepción |

## 3. Comportamiento ante caída de PostgreSQL

- **Caída antes del egreso:** `consume_egress_call` o la lectura de `installation` falla antes de iniciar `https.request`; el mediador **aborta en fail-closed** con `blockReason = 'audit_db_unavailable'`, cero tráfico saliente abandona el contenedor y `recordAudit` emite un evento JSON saneado a `stderr` (`event: 'api_audit_fallback'`, capturado por `json-file` driver).
- **Caída después de recibir respuesta del proveedor:** `consume_egress_call` ya incrementó atómicamente `token_calls = 1` en PostgreSQL antes de transmitir; si el `INSERT INTO api_audit` posterior o la actualización `flows='held'` fallan por caída instantánea de DB, `recordAudit` emite el log saneado `api_audit_fallback` a `stderr` (sin secretos), `flows` **no** queda falsamente marcado como `'held'` ni reintenta automáticamente el `code`. Comprobado tanto en pruebas unitarias Vitest como en falla forzada (`docker stop b3asynth-postgres-1`).
