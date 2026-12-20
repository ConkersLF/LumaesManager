# Conciliación de consumo API

## Reglas de conciliación verificadas

La conciliación entre indicadores globales, tabla por endpoint normalizado y eventos individuales se rige por las reglas operativas acreditadas desde `F10.2B.3B.2A`:

1. **Cero doble contabilización de pares coordinador/mediador:** Un canje OAuth genera una fila externa en `egress_mediator` (con `http_status = 200` y duración externa, p. ej. `445 ms` o `387 ms`) y una fila interna en `oauth` / `oauth_internal` (p. ej. `461 ms` o `439 ms`). Solo `egress_mediator` con `http_status IS NOT NULL` suma a `confirmedExternal`; las observaciones internas suman únicamente a `internalObservations`.
2. **Doble preservación en `HTTP 200` seguido de rechazo local:** Cuando el emparejamiento por `(correlation_id, attempt)` detecta `local_outcome = 'rejected'` (`scope_invalid`, `scope_unexpected`, etc.), la llamada externa conserva su condición de respuesta externa `HTTP 200` (`httpSuccess`) y al mismo tiempo registra el rechazo local (`httpSuccessWithLocalRejection`, `localErrors`, `permissionErrorsLocal`) sin incrementar `httpErrors`.
3. **Separación de bloqueos, inciertos y fallbacks:** `egress_blocked` y `egress_uncertain` nunca incrementan `confirmedExternal`, pero sí se desglosan por endpoint (`blocked`, `uncertain`) y razón (`blockedAndUncertainReasons`). Los eventos `api_audit_fallback` se contabilizan aparte (`fallbackCount`).
4. **Identidad aritmética global ↔ por endpoint:** Para todo reporte válido en ventana:
   - $\sum \text{byEndpoint.confirmedExternal} = \text{indicators.confirmedExternal}$
   - $\sum \text{byEndpoint.blocked} = \text{indicators.blocked}$
   - $\sum \text{byEndpoint.uncertain} = \text{indicators.uncertain}$
   - $\sum \text{byEndpoint.httpSuccess} = \text{indicators.httpSuccess}$
   - $\sum \text{byEndpoint.httpErrors} = \text{indicators.httpErrors}$

## Conciliación verificada sobre el conjunto sintético (`last30`)

Sobre el dataset sintético definido en [api-usage-fixtures.ts](../../../apps/api/src/api-usage-fixtures.ts) (`22` filas en total en `public."ApiUsageAudit"`, `21` dentro de los últimos 30 días y `1` fila de hace 45 días fuera de ventana):

| Categoría conciliada (`preset=last30`) | Cantidad verificada | Desglose |
|---|---|---|
| **Externas confirmadas (`egress_mediator` c/ HTTP)** | **12** | **7** `HTTP 200` (**5** aceptadas + **2** con rechazo local `scope_invalid` / `scope_unexpected`) + **5** errores HTTP (`401`, `403`, `429`, `500`, `503`) |
| **Observaciones internas (`oauth` / `oauth_internal`)** | **4** | Emparejadas con `/oauth/token` (`2` rechazadas + `1` aceptada) y `/users/me` (`1` aceptada); consumo externo adicional = **0** |
| **Bloqueadas antes del egreso (`egress_blocked`)** | **3** | `mode_blocked` (`/orders/search`), `refresh_blocked` (`/oauth/token`), `route_denied` (`POST /messages/packs/{pack}/sellers/{seller}`) |
| **Resultados inciertos (`egress_uncertain`)** | **2** | `upstream_timeout` (`/shipments/{id}`), `transport_error` (`/orders/search`) |
| **Fuera de ventana (`45d`)** | **1** | `GET /users/me` `200` excluida de `last30` e incluida únicamente en rango `custom` amplio |

## Referencia histórica comercial (`quarantine`)

La consulta de solo lectura verificada durante esta actividad sobre `lumaescommercial` confirma la coherencia total del modelo con el historial real:

- `4` filas totales en `public.api_audit`: **2** respuestas externas confirmadas (`POST /oauth/token`, HTTP `200`, `445 ms` y `387 ms`), **2** observaciones internas (`oauth` y `oauth_internal`), **0** `GET /users/me`, **0** consultas de ventas y **0** mensajes enviados.
- Estos valores reales no se fijaron en el código de la interfaz; sirven únicamente como referencia documental y plantilla estructural de los casos sintéticos.

## Limitación documental conocida

Como recuerda la nota de conciliación visible en la interfaz, la ausencia de una fila en auditoría no constituye prueba concluyente de que no existió transmisión externa si una reserva SQL falló o se produjo pérdida previa a persistencia (`api_audit_fallback`), ni sustituye una verificación física externa.
