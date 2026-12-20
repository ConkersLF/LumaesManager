# Conciliación de consumo API real (`public.api_audit`)

Siguiendo estrictamente [correccion-auditoria-api.md](../f10-2b-3b-2a-remediacion-oauth-real/correccion-auditoria-api.md), la fuente autoritativa de respuestas externas confirmadas emitidas por el entorno comercial es:

`component = 'egress_mediator' AND http_status IS NOT NULL`

## Registros completos verificados (`SELECT ... FROM api_audit ORDER BY id`)

| `id` | `at` (UTC) | `operation` | `method` | `normalized_path` | `duration_ms` | `http_status` | `component` | `correlation_id` | `attempt` | `block_reason` |
|---:|---|---|---|---|---:|---:|---|---|---:|---|
| `1` | `2026-12-18T03:03:19.320Z` | `oauth_exchange` | `POST` | `/oauth/token` | `445` | `200` | `egress_mediator` | `BatGSxWAC9adBhmbZrRwARlz` | `1` | `null` |
| `2` | `2026-12-18T03:03:19.324Z` | `oauth_exchange` | `POST` | `/oauth/token` | `461` | `200` | `oauth` | `BatGSxWAC9adBhmbZrRwARlz` | `1` | `null` |
| `3` | `2026-12-18T03:43:21.104Z` | `oauth_exchange` | `POST` | `/oauth/token` | `387` | `200` | `egress_mediator` | `X6XNIoJz5MyL1jTi1Yj14B3V` | `1` | `null` |
| `4` | `2026-12-18T03:43:21.146Z` | `oauth_exchange` | `POST` | `/oauth/token` | `439` | `200` | `oauth_internal` | `X6XNIoJz5MyL1jTi1Yj14B3V` | `1` | `null` |

## Totales conciliados

| Métrica | Intento 2 (`id > 2`) | Acumulado histórico (`id 1..4`) |
|---|---:|---:|
| Respuestas externas confirmadas (`component='egress_mediator' AND http_status IS NOT NULL`) | **1** (`POST /oauth/token` · HTTP 200) | **2** (una por intento) |
| Observaciones internas del coordinador (`oauth_internal` / `oauth` histórico) | **1** (`id=4`, `oauth_internal`) | **2** (`id=2` + `id=4`) |
| Consultas `GET /users/me` | **0** | **0** |
| Operaciones de renovación, ventas, productos, mensajes, pagos o facturación | **0** | **0** |
| Filas totales en `public.api_audit` | **2** (`id=3,4`) | **4** (`id=1..4`) |
| Registros fallback en logs (`api_audit_fallback`, `upstream_timeout`) | **0** | **0** |

## Concordancia con contadores de ventana

- Ventana 2 (`4bd17e7d-547a-4d5f-80f5-018b8da43246`): `token_calls = 1`, `me_calls = 0`, concordante 1:1 con `id=3` (`egress_mediator`) y `id=4` (`oauth_internal`).
- No se sumaron doblemente las filas externas (`egress_mediator`) e internas (`oauth_internal` / `oauth`).
- Cero llamadas comerciales adicionales realizadas durante el cierre y diagnóstico.
