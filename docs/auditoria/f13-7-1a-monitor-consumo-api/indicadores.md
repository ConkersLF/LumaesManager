# Indicadores, distribución temporal y estado de integración

## Indicadores principales implementados

Todos los indicadores solicitados en las Secciones 8 y 10 se calculan de forma determinista en [admin-api-usage.ts](../../../apps/api/src/admin-api-usage.ts) y se exponen tanto en tarjetas resumen como en desglose por endpoint normalizado:

| Indicador (`ApiUsageReport.indicators`) | Definición exacta |
|---|---|
| `confirmedExternal` | Filas en ventana con `component = 'egress_mediator' AND http_status IS NOT NULL`. |
| `httpSuccess` | Subconjunto de `confirmedExternal` con `http_status` en `200..299` (incluye `HTTP 200` rechazados localmente). |
| `httpSuccessWithLocalRejection` | Subconjunto de `httpSuccess` con rechazo local posterior (conserva ambos estados sin duplicar el consumo externo). |
| `blocked` | Filas con `component = 'egress_blocked'`. |
| `uncertain` | Filas con `component = 'egress_uncertain'` o `egress_mediator` sin `http_status`. |
| `httpErrors` | Respuestas externas con error HTTP del proveedor (`401`, `403`, `429`, `5xx`, otros `4xx`). |
| `authErrors` | Subconjunto de `httpErrors` con `http_status = 401`. |
| `permissionErrorsProvider` | Subconjunto de `httpErrors` con `http_status = 403`. |
| `permissionErrorsLocal` | Bloqueos locales y rechazos locales posteriores a `HTTP 200` pertenecientes a `PERMISSION_LOCAL_REASONS`. |
| `rateLimitErrors` | Subconjunto de `httpErrors` con `http_status = 429`. |
| `providerErrors` | Subconjunto de `httpErrors` con `http_status >= 500`. |
| `avgLatencyMs`, `medianLatencyMs`, `p95LatencyMs` | Calculados con `computeLatencyStats` únicamente sobre duraciones de respuestas externas confirmadas (`confirmedExternal`). Con 0 muestras retornan `null` (`Sin datos`). |
| `lastOperation` | Último evento en ventana ordenado por `(at DESC, id DESC)`. |

Adicionalmente se informan `internalObservations`, `fallbackCount` y `localErrors` para conciliación completa.

## Distribución temporal (`America/Mexico_City` / UTC)

Los límites calendarios en [api-usage.ts](../../../packages/contracts/src/api-usage.ts) se calculan mediante `resolveMexicoPeriodBounds` y `mexicoYmdToUtcMidnightIso`:

- Presets disponibles: `today` (**Hoy**), `yesterday` (**Ayer**), `last7` (**Últimos 7 días**), `last30` (**Últimos 30 días**, predeterminado), `month` (**Mes actual**) y `custom` (**Personalizado**, máximo `366` días con `from <= to`).
- **Presentación vs. procesamiento:** La interfaz presenta fechas, horas y agrupaciones diarias (`daily`) en zona `America/Mexico_City`, mientras la conversión exacta a límites UTC `[fromUtc, toUtc)` gobierna la consulta SQL y la agregación.
- Un evento ocurrido a las `23:30` en `America/Mexico_City` (equivalente a `05:30:00Z` del día UTC siguiente) queda asignado al día calendario mexicano correcto.

## Estado de integración (solo lectura) y cuota

- **Estado de integración:** Reporta `PREPARACION` (o `DESHABILITADO` cuando la bandera de compuerta `/frontend/gate` indica `STOP`), `Integración no autorizada`, `Ausencia de tokens custodiados (0)`, `Mediador detenido` y la incidencia OAuth pendiente (`scope_unexpected` en el dataset sintético, o `Sin incidencia activa` en estado vacío). No incluye botones ni endpoints mutables.
- **Límites del proveedor:** Fija `accredited: false`, `dailyLimit: null`, `monthlyLimit: null` y el texto exacto **`Límite del proveedor: no acreditado`**, omitiendo porcentajes inventados.
