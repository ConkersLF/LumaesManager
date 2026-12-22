# Resultados consolidados de pruebas y trazabilidad (`Sección 22`)

Se distingue estrictamente entre los controles ejecutados directamente por Antigravity durante esta auditoría y la línea base heredada reportada por Codex.

## 1. Pruebas ejecutadas directamente por Antigravity (2026-12-21)

| Ejecución | Entorno | Resultado observado |
|---|---|---|
| Siete recorridos `scripts/run-close-3c.ps1` (`None`, `Operators`, `api`, `egress`, `Stop`, `Expiry`, `Persistence`) | Docker Compose aislado `lc3*`, PostgreSQL 18 real, `lumaescommercial:3c-close-01`, mTLS real | **`7/7` aprobados (`rc=0`)** (`103.40`, `25.24`, `33.06`, `21.26`, `29.40`, `32.68`, `30.80` s) tras fallo inicial de saturación de subredes Docker en `Operators` (`0.77 s`, resuelto retirando `12` redes puente `lc3*` huérfanas sin borrar volúmenes) |
| Sonda PostgreSQL 18 real (`lc3probe01` + `probe_sql_3c.cjs`) | Roles reales `oauth`, `egress_mediator`, `postgres`; `lumaescommercial:3c-close-01` | **`10/10` escenarios ejecutados (`rc=0`)**: `T10_concurrent_claim`, `T11_egress_correlation_neg`, `T13_1` (`identity_mismatch`), `T13_2` (`policy_mismatch`), `T12_1`, `T12_2`, `T12_2b`, `T12_3`, `T12_4`, `T15_stop_blocks_late_custody` |
| Sonda Windows PowerShell 5.1 (`run_ps_probes_3c.ps1` + prueba abierta `AbandonedMutex`) | Host Windows PowerShell 5.1 | **`4/4` comprobaciones (`rc=0`)**: aislamiento `Mutex` entre proyectos (`mB=True;mA=False`), recuperación `AbandonedMutexException` (`caught=True`), contrato `Read-DrainReport`/`Assert-Drained` ante `rc=1`/JSON inválido/vacío con texto `CLOSED_AND_RECONCILED`, y bloqueo `EgressDown` tras `STOP` (`rc=1`) |
| Composición en seco `docker compose config --format json` | Windows CLI sin levantar producción | `7/7` servicios en `lumaescommercial:3c-close-01`; `LUMAES_IDENTITY_REVIEW` ausente por defecto y simétrico `'candidate-3c'` con `identity-3c.review.yaml` |
| Suite Vitest focalizada en auditoría (`APP_ENV=testing`, `RESOURCE_ENV=testing`, `ML_MODE=disabled`) | Host Windows | **`3/3` archivos, `18/18` pruebas aprobadas** (`oauth-close-audit-3c.test.ts` `4/4` nueva + `oauth-candidate-audit-3c.test.ts` `6/6` + `oauth-granular-audit-3c.test.ts` `8/8`) en `5.46 s` |
| Análisis estático global (`pnpm.cmd typecheck` y `pnpm.cmd lint`) | Workspace completo (`7/8` proyectos TS + ESLint) | **`0` errores (`rc=0`)** tras añadir `oauth-close-audit-3c.test.ts` |

## 2. Resultados heredados conservados (Codex y validaciones previas)

Al no haberse modificado ningún archivo funcional comercial ni de UI durante esta auditoría:
- **Vitest restante:** `44/44` archivos restantes / `823/823` pruebas heredadas de la corrida completa `837/837` en `46` archivos (`153.42 s`) acreditada por Codex (inventario acumulado actual: **`47` archivos / `841` pruebas**).
- **Integración, POSIX y visual:** `pnpm build`, `79/79` escenarios WireMock, `13/13` controles POSIX, `100` ciclos schedule, `60` efectos concurrentes, `18` migraciones Prisma, `3` extensiones SQL (`f131.sql`, `f132.sql`, `f1371a.sql`) y `60/60` validaciones visuales heredadas.
- **Línea externa:** `0` nuevas solicitudes reales a Mercado Libre.
