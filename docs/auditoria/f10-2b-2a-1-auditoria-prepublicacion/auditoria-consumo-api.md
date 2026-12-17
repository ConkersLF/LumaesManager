# F10.2B.2A.1 · Registro centralizado de consumo de API externa

Implementado en PostgreSQL ([schema.sql](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/schema.sql), [guard_v2.sql](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/guard_v2.sql)), [egress.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/egress.cjs) y contrato TypeScript en [ml-integration.ts](file:///D:/Desarrollo/LumaesManager/apps/web/lib/ml-integration.ts).

## Esquema PostgreSQL (`quarantine.api_audit`)

- Columnas almacenadas: `id`, `at` (`timestamptz`), `operation`, `method` (`GET`|`POST`), `normalized_path` (sin query string), `duration_ms`, `http_status` (nulo cuando es bloqueo previo a red), `block_reason` (`null` en llamadas cursadas), `component`, `correlation_id`, `attempt`.
- **Privilegios mínimos:** `oauth` solo posee `INSERT` y uso de secuencia `api_audit_id_seq`; `audit`, `panel` y `archive` solo poseen `SELECT`; nadie fuera de `commercial_ddl`/`postgres` puede borrar o actualizar registros (`intake` bloqueado con `42501`).
- **Exclusión estricta de secretos:** nunca registra `access_token`, `refresh_token`, `client_secret`, códigos OAuth, cabecera `Authorization`, query strings sensibles ni cuerpos de conversaciones o respuestas.

## Distinción entre solicitudes cursadas y denegadas

- En la prueba integral con proceso mediador separado (`BRW_EGRESS_AND_API_AUDIT_OK count=10`) quedaron registrados en `api_audit`:
  - Solicitudes autorizadas: `operation='oauth_exchange'` (`http_status=200, block_reason=null`), `operation='users_me'` (`http_status=200, block_reason=null`).
  - Solicitudes bloqueadas: `refresh_blocked`, `route_denied`, `ip_literal_denied` y `stop_active` (`http_status=null`, `block_reason` poblado).
  - Búsqueda verificada: cero ocurrencias de tokens, secretos o códigos en la tabla serializada.

## Contrato para el futuro monitor UI en `/integracion/mercadolibre`

Sin implementar todavía nueva interfaz visual en React, [ml-integration.ts](file:///D:/Desarrollo/LumaesManager/apps/web/lib/ml-integration.ts) define `MlApiConsumptionEntry`, `MlApiConsumptionSummary`, `parseApiConsumptionEntry(...)` y `summarizeApiConsumption(...)` (validados por prueba unitaria en [ml-integration.test.ts](file:///D:/Desarrollo/LumaesManager/apps/web/lib/ml-integration.test.ts)), rechazando registros con campos inesperados o rutas que contengan `?`.
