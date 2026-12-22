# Auditoría prioritaria de `CloseAuthWindow`

Se evaluó [`scripts/commercial-control.ps1`](../../../../../scripts/commercial-control.ps1) (líneas `101-131` y `276-313`) junto con [`infrastructure/commercial/admin.cjs`](../../../../../infrastructure/commercial/admin.cjs) (`172-215`) en código y en ejecución real sobre PostgreSQL 18 + contenedores Docker independientes.

## 1. Secuencia transaccional verificada

1. Adquisición exclusiva del Mutex `Global\LumaesControl_<ProjectName>` (`WaitOne(0)`) y validación de paridad Compose exigiendo `lumaescommercial:3c-close-01`.
2. Ejecución de `migrate close-auth`: dentro de transacción `REPEATABLE READ` con `SELECT * FROM installation FOR UPDATE`, bloquea si `stopped=true`, cierra ventanas `active` preservando `close_reason` (`COALESCE(close_reason,'owner_normal_close')`), revoca flujos en estado `pending` o `returned` conservando intactos los `exchanging`, cambia `installation.mode` a `'PREPARACION'` y registra eventos en `journal`.
3. Espera acotada de `10` segundos (`[Diagnostics.Stopwatch]`) consultando `drain-status` cada `500 ms` mientras `state -eq 'CLOSED_PENDING_RECONCILIATION'`. (En laboratorio Windows, cada invocación `docker compose run` tarda ~`0.9-1.1 s`, por lo que `10` s equivalen a ~`8-9` sondeos efectivos).
4. Invocación obligatoria de `Assert-Drained $closeStatus` antes de cualquier inspección o recreación Docker.

## 2. Garantías acreditadas ante operaciones en vuelo y cierre limpio

- **Latencia de `26 s` (recorrido `None` y fallo `api`):** al vencer el presupuesto de `10 s` con `inFlightExchanging=1` y `unreconciledTokenWindows=1`, `CloseAuthWindow` devuelve `EGRESS_STOP_BLOCKED: CLOSED_PENDING_RECONCILIATION` con código de salida distinto de `0`. Se verificó `BLOCKED_IDS_UNCHANGED`: ni `api`, ni `egress`, ni `web` fueron recreados y la custodia en vuelo continuó intacta.
- **Finalización dentro del presupuesto (`2 s`):** concluye durante la ventana de sondeo, pasa a `CLOSED_AND_RECONCILED` y procede con código `0`.
- **Reconsulta administrativa y omisión de recreación (`RECHECK_OK`):** una segunda invocación de `CloseAuthWindow` tras completarse la persistencia devuelve `CLOSED_AND_RECONCILED`, inspecciona los `Env` de `api`, `egress` y `web` y, al comprobar `ML_MODE=PREPARACION` vigente, omite `--force-recreate` evitando reiniciar contenedores innecesariamente.

## 3. Riesgos y observaciones acotadas

- Si un flujo es rechazado determinísticamente **antes** de consumir `/oauth/token` tras el reclamo CTE (`HALLAZGO-CT-02`), `CloseAuthWindow` clasifica la ventana como `UNRESOLVED` y falla cerrado (`UNCERTAIN_REQUIRES_REVIEW`). No hay recreación prematura ni pérdida de tokens, pero obliga a inspección administrativa antes de reabrir o detener `egress`.
- En Windows PowerShell, el parámetro `CloseAuthWindow` no asume nunca que agotar los `10` s implique cierre limpio: el rechazo es determinístico mientras exista trabajo en vuelo o incierto.
