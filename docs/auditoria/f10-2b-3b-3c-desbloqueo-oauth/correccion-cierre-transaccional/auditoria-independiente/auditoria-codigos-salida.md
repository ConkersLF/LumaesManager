# Auditoría de estados administrativos y códigos de salida (`Sección 16`)

Se validó el contrato de señales, excepciones terminantes, propagación de `$LASTEXITCODE` y parseo estricto en [`scripts/commercial-control.ps1`](../../../../../scripts/commercial-control.ps1) mediante código, recorridos completos y sonda PowerShell 5.1 dedicada (`T16_exit_contract`).

## 1. Señales y salidas observadas

| Estado / Señal | Código de salida PS | Excepción terminante (`$ErrorActionPreference='Stop'`) | Comportamiento verificado |
|---|---|---|---|
| `CLOSED_AND_RECONCILED` | `0` (solo si Docker/comandos posteriores terminan `0`) | Ninguna en conciliación | Recorridos `None` (`1+1`, `RECHECK_OK`), `Expiry` (`EXPIRY_HELD_OK`), `T10`, `T13_1` |
| `CLOSED_PENDING_RECONCILIATION` | `!= 0` (`1`) | `EGRESS_STOP_BLOCKED: CLOSED_PENDING_RECONCILIATION` | Recorridos `None` (`26 s`) y `api` (`inFlightExchanging=1`); bloquea `EgressDown` y `OpenAuthWindow` sin recrear |
| `UNCERTAIN_REQUIRES_REVIEW` | `!= 0` (`1`) | `EGRESS_STOP_BLOCKED: UNCERTAIN_REQUIRES_REVIEW` | Recorridos `None` (`UNRESOLVED`/`UNCERTAIN`), `egress`, `Persistence`, `T12_2b`, `T12_3`, `T13_2` |
| `ADMIN_TRANSITION_BUSY` | `!= 0` (`1`) | `ADMIN_TRANSITION_BUSY` | Recorrido `Operators` y sonda `T14_cross_project_mutex` (`WaitOne(0)==False`) |
| `EGRESS_STOP_BLOCKED` (SQL/STOP) | `!= 0` (`1`) | `EGRESS_STOP_BLOCKED: SQL unavailable or admission not closed` | `testdb-1` apagado (`Error EAI_AGAIN` en `None`) y tras `STOP` (`T16_egress_down_after_stop`, `rc=1`) |

## 2. Comprobación de errores falsamente exitosos y fallos de parsing (`T16_exit_contract`)

Se verificó directamente contra la implementación real de `Read-DrainReport` y `Assert-Drained` extraída de `commercial-control.ps1`:
1. **Literal `CLOSED_AND_RECONCILED` con `$LASTEXITCODE = 1`:** `Read-DrainReport` evalúa primero `if ($LASTEXITCODE -ne 0)` y lanza `EGRESS_STOP_BLOCKED: SQL unavailable or admission not closed` aunque el JSON contenga `"state":"CLOSED_AND_RECONCILED"`.
2. **Salida mezclada o JSON inválido con código `0`:** `CLOSED_AND_RECONCILED not-json` provoca error terminante de `ConvertFrom-Json` (`Primitivo JSON no válido`), rechazando cualquier interpretación de texto plano por advertencia o basura previa.
3. **Salida vacía:** lanza `Invalid drain report`.
4. **Fallo posterior de Docker:** cada bloque en `Up`, `OpenAuthWindow`, `CloseAuthWindow`, `EgressUp`, `EgressDown` verifica explícitamente `if ($LASTEXITCODE -ne 0) { throw '...' }` tras los comandos Docker; una línea de conciliación positiva nunca convierte un fallo de recreación o detención Docker en código de salida `0`.
