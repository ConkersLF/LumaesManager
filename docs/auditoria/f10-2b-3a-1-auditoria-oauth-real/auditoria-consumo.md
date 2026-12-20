# Auditoría de consumo API (`api_audit`) y registros · F10.2B.3A.1

---

## 1. Cobertura y semántica de la tabla `api_audit` (`guard_v3.sql`)

La tabla `public.api_audit` registra cada intento evaluado por el mediador `egress.cjs`:

| Columna | Contenido | Distinción de escenarios |
|---|---|---|
| `operation` | `'oauth_exchange'`, `'users_me'`, `'denied'` | Separa peticiones válidas permitidas de rechazos antes del egreso. |
| `method` | `'POST'`, `'GET'`, etc. | Método normalizado recibido. |
| `normalized_path` | `'/oauth/token'`, `'/users/me'`, etc. | Ruta sin query string ni secretos. |
| `created_at` | `timestamptz` | Fecha/hora exacta de registro. |
| `duration_ms` | `int >= 0` | Latencia medida por reloj monotónico. |
| `http_status` | `int` o `NULL` | Código HTTP devuelto por Mercado Libre (`200`, `400`, etc.); `NULL` cuando hubo bloqueo previo, timeout, error de red o redirección rechazada. |
| `block_reason` | Texto acotado (o `NULL`) | Distingue inequívocamente:<br>• Bloqueo previo: `mode_blocked`, `host_denied`, `route_denied`, `query_denied`, `ip_literal_denied`, `private_ip_denied`, `refresh_blocked`, `invalid_client_id`, `invalid_redirect_uri`, `token_binding_mismatch`, `window_call_limit`, `window_expired`<br>• Redirección rechazada: `redirect_blocked`<br>• Timeout: `upstream_timeout`<br>• Error/incierto: `upstream_network_error` / `upstream_parse_error`<br>• Fallo BD: `audit_db_unavailable`. |
| `component` | `'egress_mediator'` / `'synth_egress'` | Identifica el componente emisor. |
| `correlation_id` | UUID/hex truncado de flujo | Correlaciona canje, `/users/me` y ventana sin exponer `state` crudo. |
| `attempt` | `int >= 1` | Número de intento reportado (`1` por defecto). |

---

## 2. Protección de secretos en auditoría y registros (`sanitizeAuditEntry`)

- `sanitizeAuditEntry()` en `egress.cjs`:
  - Trunca campos de texto y elimina caracteres ASCII de control (`[\x00-\x1f\x7f]`) previniendo inyección de saltos de línea/logs.
  - Nunca almacena ni registra `access_token`, `refresh_token`, `client_secret`, `code`, `code_verifier`, cookies (`__Host-*`), cabeceras `Authorization` ni parámetros de query o cuerpos HTML/JSON del proveedor.
- En pruebas vivas sobre `b3a1synth` (`egress-pg-down`), se verificó `docker logs b3a1synth-egress-1` garantizando ausencia literal de `$clientSec`, `APP_USR_HELD_001` y `TG_HELD_001`.

---

## 3. Análisis honesto de registros fallback en `stderr`

Cuando PostgreSQL no está disponible al llamar `getGrant()` o falla `INSERT INTO api_audit`:
- El mediador **falla cerrado (`403 audit_db_unavailable`)** y escribe una línea JSON estructurada por `stderr`:
  ```json
  {"event":"api_audit_fallback","operation":"denied","method":"POST","normalizedPath":"/oauth/token","durationMs":1202,"httpStatus":null,"blockReason":"audit_db_unavailable","component":"egress_mediator","correlationId":"...","attempt":1}
  ```
- **Limitaciones reales de evidencia y persistencia:**
  1. `stderr` (`docker logs`) reside en el driver de logs del contenedor `egress` y **no se respalda dentro del `.box` ni persiste tras eliminar el contenedor `egress` (`EgressDown`)**.
  2. Tampoco incluye firma criptográfica ni tabla inmutable en disco si la caída ocurrió antes de insertar en `public.api_audit`.
  3. **Recomendación operativa incluida en guía F10.2B.3B:** Antes de ejecutar `EgressDown` tras una falla o error `uncertain`/`audit_db_unavailable`, el propietario debe capturar/inspeccionar `docker logs lumaescommercial-egress-1 --timestamps` porque remover `egress` destruye el buffer volátil de `stderr` del contenedor.

---

## 4. Aclaración terminológica: base de datos `quarantine` vs. esquema SQL `public`

Para evitar confusiones operativas al ejecutar consultas o respaldos en `lumaescommercial-postgres-1`:
- **`quarantine`** es el nombre de la **base de datos lógica** dentro de la instancia PostgreSQL (`-d quarantine` en comandos `psql` o cadena de conexión; igualmente en `admin.cjs` `rehydrated quarantine ...` alude a esa BD y no a la tabla).
- **`public`** es el **esquema SQL estándar** dentro de la base de datos `quarantine`, donde habitan todas las tablas operativas (`public.installation`, `public.flows`, `public.notices`, `public.panel_sessions`, `public.permissions`, `public.journal`, `public.auth_windows`, `public.api_audit`).
- Además, la palabra **"cuarentena"** aparece en la UI (`Cuenta en cuarentena`) referida al estado operativo cerrado en el que las credenciales permanecen cifradas sin uso comercial activo.
