# F10.2B.3B.2 · Conciliación de consumo API real (Bloque K)

Consulta ejecutada sobre `public.api_audit` empleando la columna temporal verificada **`at`** (`BEGIN READ ONLY -> ROLLBACK`):

## 1. Registros observados en `public.api_audit`

| id | operation | component | method | normalized_path | http_status | block_reason | duration_ms | correlation_id | attempt | at (UTC) |
|---|---|---|---|---|---|---|---|---|---|---|
| `1` | `oauth_exchange` | `egress_mediator` | `POST` | `/oauth/token` | `200` | `null` | `445` | `BatGSxWAC9adBhmbZrRwARlz` | `1` | `2026-12-18T03:03:19.320Z` |
| `2` | `oauth_exchange` | `oauth` | `POST` | `/oauth/token` | `200` | `null` | `461` | `BatGSxWAC9adBhmbZrRwARlz` | `1` | `2026-12-18T03:03:19.324Z` |

*(No existen filas adicionales para `users_me`, `refresh_token`, `orders`, `messages`, `items`, `shipments` ni bloqueos previos al egreso).*

---

## 2. Conciliación contra `auth_windows`, `flows`, `journal` y logs

1. **Transmisiones externas reales:** Exactamente **1 llamada HTTPS real** salió hacia `https://api.mercadolibre.com/oauth/token` (`grant_type=authorization_code`), confirmada por:
   - `auth_windows`: `window_id=f7b6179f-f5bb-410d-ba22-26f40aa4658d`, **`token_calls = 1`**, **`me_calls = 0`**, `status = 'consumed'`, `close_reason = 'exchange_scope_invalid'`.
   - `api_audit`: ambos registros comparten el mismo `correlation_id` (`BatGSxWAC9adBhmbZrRwARlz`) y ocurrieron con `4 ms` de diferencia (`id=1` en `egress_mediator` al ejecutar el egreso real en `445 ms`; `id=2` en `oauth` dentro del contenedor `api` al envolver el transporte mTLS hacia `egress` en `461 ms`).
2. **Explicación de la doble fila en `api_audit`:** El coordinador en [oauth.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/oauth.cjs#L76) instancia `createMediator` pasándole `db` (`pool`) **y** un `transport` que apunta al servicio remoto `egress` ([server.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/server.cjs#L303)), el cual también ejecuta `createMediator` contra la misma BD. Aunque el presupuesto SQL solo se descontó una vez (`egress_mediator` llama `consume_egress_call`), ambos procesos insertaron una fila de auditoría para la misma petición saliente. Se documenta como mejora para revisión de Codex.
3. **Registros fallback en `stderr`:** Tanto `docker logs lumaescommercial-egress-1 --timestamps` como `docker logs lumaescommercial-api-1 --tail 100 --timestamps` permanecieron vacíos antes de `EgressDown` (cero fallos de BD en auditoría y cero secretos emitidos).
4. **Distinción solicitada:** `0` solicitudes bloqueadas antes del egreso en `api_audit`; `1` solicitud efectivamente transmitida a Mercado Libre (`POST /oauth/token` -> `HTTP 200`); `0` llamadas a `GET /users/me`.
