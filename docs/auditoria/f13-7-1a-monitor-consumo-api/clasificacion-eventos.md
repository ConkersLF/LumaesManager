# Clasificación de eventos y componentes

## Reglas de clasificación en `aggregateApiUsageReport`

La clasificación se implementa en [admin-api-usage.ts](../../../apps/api/src/admin-api-usage.ts) sin usar `COUNT(*)` general ni colapsar operaciones distintas que compartan `correlation_id`:

| Condición de origen (`component`, `http_status`, `local_outcome`) | Clasificación resultante (`ApiUsageClassification`) | ¿Suma a consumo externo confirmado? |
|---|---|---|
| `component = 'api_audit_fallback'` | `audit_fallback` | **No** (registra fallo de auditoría `fallbackCount`). |
| `component IN ('oauth', 'oauth_internal')` | `internal_observation` | **No** (incrementa `internalObservations`; si `local_outcome = 'rejected'` y no existe par `egress_mediator` `2xx` en la ventana, registra rechazo local sin sumar consumo). |
| `component = 'egress_blocked'` | `blocked_local` | **No** (incrementa `blocked`, `localErrors` y, si aplica razón de política/scope/ventana/modo, `permissionErrorsLocal`). |
| `component = 'egress_uncertain'` o (`component = 'egress_mediator'` con `http_status IS NULL`) | `uncertain_result` | **No** (incrementa `uncertain`; timeouts o cortes post-despacho se auditan por separado). |
| `component = 'egress_mediator'` y (`http_status` en `300..399` o razón `redirect_denied` / `response_oversize`) | `external_redirect_rejected` | **Sí** (incrementa `confirmedExternal` y `localErrors`). |
| `component = 'egress_mediator'` y `http_status` en `200..299` con rechazo local directo o par `(correlation_id, attempt)` en `oauth` / `oauth_internal` con `local_outcome = 'rejected'` | `external_success_local_reject` | **Sí** (incrementa `confirmedExternal`, `httpSuccess`, **`httpSuccessWithLocalRejection`**, `localErrors` y `permissionErrorsLocal`, conservando ambos hechos: respuesta externa `200` y rechazo local posterior, sin inflar `httpErrors`). |
| `component = 'egress_mediator'` y `http_status` en `200..299` sin rechazo local | `external_success` | **Sí** (incrementa `confirmedExternal` y `httpSuccess`). |
| `component = 'egress_mediator'` y `http_status = 401` | `external_auth_error` | **Sí** (incrementa `confirmedExternal`, `httpErrors` y `authErrors`). |
| `component = 'egress_mediator'` y `http_status = 403` | `external_permission_error` | **Sí** (incrementa `confirmedExternal`, `httpErrors` y `permissionErrorsProvider`). |
| `component = 'egress_mediator'` y `http_status = 429` | `external_rate_limit` | **Sí** (incrementa `confirmedExternal`, `httpErrors` y `rateLimitErrors`). |
| `component = 'egress_mediator'` y `http_status >= 500` | `external_provider_error` | **Sí** (incrementa `confirmedExternal`, `httpErrors` y `providerErrors`). |
| `component = 'egress_mediator'` y otros `4xx` (`400`, `404`, etc.) | `external_http_error` | **Sí** (incrementa `confirmedExternal` y `httpErrors`). |

## Distinción entre errores locales y errores de Mercado Libre

- **Errores devueltos por Mercado Libre:** Provienen únicamente de respuestas HTTP de error recibidas por `egress_mediator` (`401`, `403`, `429`, `5xx`, otros `4xx`).
- **Errores y rechazos locales:** Abarcan bloqueos previos al egreso (`mode_blocked`, `refresh_blocked`, `route_denied`, `host_denied`, `query_denied`, `ip_literal_denied`, `private_ip_denied`, `window_call_limit`, `window_missing`, `stop_active`), redirecciones o respuestas rechazadas por el mediador (`redirect_denied`, `response_oversize`), y rechazos locales tras recibir `HTTP 200` en OAuth (`scope_invalid`, `scope_unexpected`, `scope_missing`, `scope_omitted`, `scope_empty`, `scope_invalid_type`, `scope_invalid_format`, `scope_too_long`, `refresh_token_missing`, `identity_missing`, `identity_mismatch`).
- **Motivos saneados:** Los textos visibles provienen exclusivamente del catálogo fijo `REASON_LABELS` o de códigos alfanuméricos acotados (`Incidencia registrada (<code>)`), nunca de cuerpos crudos del proveedor.
