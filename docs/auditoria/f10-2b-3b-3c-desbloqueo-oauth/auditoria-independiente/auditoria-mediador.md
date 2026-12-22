# Auditoría del mediador de egreso y presupuesto SQL (Sección 14)

## Reglas de egreso y binding verificadas en [`egress.cjs`](../../../../infrastructure/commercial/egress.cjs) y [`guard_v3.sql`](../../../../infrastructure/commercial/guard_v3.sql)

1. **Rutas y origen exclusivos (`classifyAndValidate` líneas 71-192):**
   - Solo permite `ML_MODE === 'AUTORIZACION_PUNTUAL'` (`stop_active` en `DESHABILITADO`, `mode_blocked` en `PREPARACION`).
   - Origen exacto `https://api.mercadolibre.com`, sin IP literal, sin `username`/`password`/`hash`/query string, `redirect: 'error'` en transporte.
   - Operaciones máximas permitidas: `POST /oauth/token` (`grant_type=authorization_code` con exactos 6 campos requeridos, `client_id` y `redirect_uri` exactos, prohibido `refresh_token` → `refresh_blocked`) y `GET /users/me` (requiere cabecera `Bearer`). Toda otra ruta (órdenes, envíos, ítems, mensajes, facturación, publicidad, pagos, `F13`) devuelve `route_denied`.
   - `attempt !== 1` rechazado con `retry_denied` (`egress.cjs:303`).
2. **Vinculación en memoria del portador (`boundTokens`, líneas 273, 305-316, 465-486):**
   - Al responder `POST /oauth/token` con HTTP 200 y validación estructural + `identityScope(...).ok`, almacena SHA-256 del `access_token` (`crypto.timingSafeEqual`), ligado a `bindKey = windowId`, `flow: correlationId`, y `expiresAt` (`<= 60000 ms` desde inicio de la petición).
   - En `GET /users/me`, `boundTokens.delete(bindKey)` consume **antes** de verificar (incluso un intento inválido invalida el enlace, bloqueando reintentos y replays).
   - Probado empíricamente en laboratorio multi-contenedor (`luma3caudit_iso_113038`):
     - `correlationId` distinto (`corr-WRONG`) → `token_binding_mismatch` y destrucción del vínculo (la llamada siguiente incluso con `corr-A` vuelve a fallar).
     - Bearer distinto → `token_binding_mismatch`.
     - `windowId` distinto o ausente → `token_binding_mismatch` / `window_missing`.
     - Replay de `/users/me` → `token_binding_mismatch` + SQL `window_call_limit`.
     - Reinicio del contenedor mediador entre `/oauth/token` y `/users/me` (`docker restart luma3caudit_iso_113038-egress-proc`) → `boundTokens` en memoria se pierde y `/users/me` falla cerrado con **`token_binding_mismatch`** (`MEDIATOR_RESTART_WIPED_BINDING_PASS`).
3. **Presupuesto atómico SQL en PostgreSQL real (`guard_v3.sql:31-67`):**
   - `consume_egress_call` (`SECURITY DEFINER`, propietario `commercial_ddl`, `EXECUTE` exclusivo a `egress_mediator`) toma `pg_advisory_xact_lock(22141)`, bloquea fila `auth_windows` (`FOR UPDATE`), verifica `NOT stopped`, `mode = 'AUTORIZACION_PUNTUAL'`, `generation`, `seller`, `expires_at > now()`, admite `<= 1` `oauth_exchange` y luego `<= 1` `users_me` (`token_calls <> 1` impide `/users/me` sin canje previo).
   - Probado contra PostgreSQL 18 real: segunda llamada a `POST /oauth/token` dentro de la misma ventana retorna `{ allowed: false, block_reason: 'window_call_limit' }` (`MTLS_BINDING_AND_RACE_PASS`).
   - Confirmado principio documental: consumir `consume_egress_call` precede al envío (`dispatched`), por lo que una reserva SQL consumida no acredita recepción exitosa en Mercado Libre (`egress_uncertain` si falla red/timeout sin `httpStatus`).
