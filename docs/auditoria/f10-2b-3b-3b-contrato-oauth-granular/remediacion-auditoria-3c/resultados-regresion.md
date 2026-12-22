# Resultados de regresión posterior a la remediación

Todas las pruebas de regresión se ejecutaron **después del último cambio funcional en código y pruebas**, diferenciando explícitamente lo reejecutado en esta actividad de lo heredado conforme a la Sección 19.

## 1. Resultados reejecutados después de la última edición funcional

| Verificación | Entorno | Comando / Referencia | Resultado exacto observado |
| :--- | :--- | :--- | :--- |
| **Compilación (`build`)** | Host Windows | `pnpm.cmd build` (7 paquetes + `@lumaes/database` Prisma sobre 18 migraciones) | `BUILD_EXIT=0` (`0` errores) |
| **Verificación de tipos (`typecheck`)** | Host Windows | `pnpm.cmd typecheck` (`7` paquetes del monorepo) | `TYPECHECK_EXIT=0` (`0` errores) |
| **Análisis estático (`lint`)** | Host Windows | `pnpm.cmd lint` (`eslint apps packages tests`) | `LINT_EXIT=0` (`0` errores) |
| **Subconjunto portable Windows (`H-01`)** | Host Windows (`ML_MODE=disabled`) | [`preparacion-3c.md`](../preparacion-3c.md#L16-L30) sobre `commercial-environment.test.ts` + `oauth-granular-audit-3c.test.ts` | `17 passed \| 31 skipped (48)` en `commercial-environment.test.ts` (`FOCUSED_EXIT=0`); `8/8 passed` en `oauth-granular-audit-3c.test.ts` (`WIN_INDEP_EXIT=0`) |
| **Suite Vitest completa Linux/POSIX** | Contenedor Linux `lumaaudit155` (`apps/api/test` y `infrastructure/commercial` montados `:ro`, Postgres + Redis reales) | `vitest run --exclude infrastructure/commercial/verify-provision.test.cjs --no-file-parallelism --no-color` | **`45 passed (45)` archivos / `827 passed (827)` pruebas** (`138.74s`, `VITEST_FULL_EXIT=0`), incluyendo **`48/48`** en `commercial-environment.test.ts` y **`8/8`** en `oauth-granular-audit-3c.test.ts` |
| **Escenarios históricos WireMock** | `lumaaudit155` (`api` + `wiremock` + `postgres` + `redis`) | `node /lab/lab.mjs test` | **`79/79 PASS`** (`SCENARIOS_EXIT=0`) |
| **Prueba integrada OAuth Chromium y concurrencia (`monitor.cjs`)** | `lumaaudit155-browser:test` + `oauthfake` | `node scripts/monitor.cjs` (`-Action monitor`) | `MONITOR_EXIT=0` (`60` efectos concurrentes, `100` ciclos schedule, `errors: 0`, OAuth Chromiumstrict host/PKCE/replay/tampering OK, recuperación tras caída de API/terminación OK) |
| **Controles POSIX en nueva imagen comercial** | Contenedor Linux `--tmpfs --network none` (`lumaescommercial:f10-2b-3b-3c-remediacion`) | `verify-provision.test.cjs` | **`13/13 PASS`** (`NEW_IMG_POSIX_EXIT=0`) |
| **Respaldo, rotación atómica `rekey` y `Rehydrate`** | Sandbox aislado `lumaremed3c` (eliminado al cerrar) | `verify-remed3c-recovery.cjs` | `PRE_SYNC_OK`, `SYNC_OK`, `VERIFY_OUT=restored`, `REHYDRATE_OUT=rehydrated`, `REHYDRATE_VERIFY_EXIT=0`, `SANDBOX_CLEANUP_EXIT=0` |

## 2. Resultados heredados sin reejecución (justificados por Sección 19)

- **Comprobaciones visuales generales en Chromium (`60` comprobaciones frontend):** se conservan **heredadas** de la línea base verificada por Codex (`49421b6`), ya que esta remediación **no modificó componentes visual/TSX/CSS de `apps/web`**, limitándose a código comercial aislado (`.cjs`), pruebas y documentación; únicamente el flujo navegador OAuth/sesión administrativa de `monitor.cjs` se reejecutó sobre `lumaaudit155`.
- **Incidencia visual menor de `favicon`:** se mantiene documentada como pendiente visual menor diferido.

## 3. Estado posterior del laboratorio `lumaaudit155`

Al finalizar las ejecuciones se detuvieron todos los contenedores (`STOP_EXIT=0`), retornando `lumaaudit155` limpiamente a estado `exited(7)`.
