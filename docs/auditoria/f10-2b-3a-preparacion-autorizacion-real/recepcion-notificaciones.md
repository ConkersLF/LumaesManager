# Recepción de notificaciones (`webhooks/mercadolibre`) durante OAuth

## 1. Independencia física y lógica del receptor (`receiver`)

- `receiver` (`intake` sobre `intake`/`inbox`) opera en contenedores e hilos separados de `api` (`oauth`) y `egress` (`egress_mediator`).
- Durante la instalación de `egress`, la recreación selectiva de `api` tras `InstallClientSecret`, la apertura de `OpenAuthWindow` (`egress`, `api`, `web`) y el cierre `CloseAuthWindow`, **`lumaescommercial-receiver-1` y `postgres` no se reinician** (`EGRESS_UP_WITHOUT_RECEIVER_RESTART_OK`, `API_RECREATED_WITH_ZERO_RECEIVER_DOWNTIME_OK`).

## 2. Cobertura por etapa OAuth y fallos de dependencias (`b3asynth`)

| Momento del ciclo / fallo | Aviso enviado | Respuesta HTTP | Resultado en `quarantine.notices` | Consumidores comerciales / F13 |
|---|---|---|---|---|
| Antes de abrir ventana (`PREPARACION`) | `b3a-n1-before` | `200` | Preservado (`unverified`, `hold`) | Deshabilitados (`0`) |
| Con `OpenAuthWindow` activo | `b3a-n2-opened` | `200` | Preservado | Deshabilitados (`0`) |
| Durante flujo OAuth `pending` | `b3a-n3-pending` | `200` | Preservado | Deshabilitados (`0`) |
| Tras intercambio `held` validado | `b3a-n4-held` | `200` | Preservado | Deshabilitados (`0`) |
| Después de `CloseAuthWindow` (`PREPARACION`) | `b3a-n5-closed` | `200` | Preservado | Deshabilitados (`0`) |
| Caída de **Redis** (`b3asynth-redis-1` detenido) | `b3a-n6-redis-down` | **`200`** | Preservado (`receiver` no depende de Redis) | Deshabilitados (`0`) |
| Caída de **PostgreSQL** (`b3asynth-postgres-1` detenido) | `pg-down` | **`503`** | No persistido, rechazo fail-closed al emisor | Deshabilitados (`0`) |

Además, la corrida de abuso anti-ráfaga en `run_browser_audit.ps1` confirmó `60` notificaciones `missing-id` aceptadas (`200`), bloqueo `429` al superar el umbral y aceptación continua (`200`) de avisos canónicos con `_id` (`RECEIVER_ABUSE_GUARD_429_AND_CANONICAL_200_OK`, `61` avisos totales preservados).
