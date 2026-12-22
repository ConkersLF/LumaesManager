# Resultados de regresión verificados

Todos los controles siguientes se ejecutaron **después del último cambio funcional** (ningún resultado funcional afectado se reporta únicamente como heredado):

| Verificación | Entorno exacto | Comando / Referencia | Resultado observado | Estado |
| :--- | :--- | :--- | :--- | :--- |
| **Compilación (`build`)** | Host Windows (`7` proyectos del workspace) | `pnpm.cmd build` (`next build` + `tsc`) | `EXIT=0` (`0` errores; restaurado `next-env.d.ts` limpio y revalidado `typecheck`/`lint`) | **Ejecutada** |
| **TypeScript (`typecheck`)** | Host Windows (`7` proyectos) | `pnpm.cmd typecheck` | `EXIT=0` (`0` errores tras última edición) | **Ejecutada** |
| **ESLint (`lint`)** | Host Windows (`apps`, `packages`, `tests`) | `pnpm.cmd lint` | `EXIT=0` (`0` errores ni warnings bloqueantes tras última edición) | **Ejecutada** |
| **Suite Vitest completa Linux** | Contenedor `lumaaudit155` (`postgres`, `redis`, `oauthfake`, `wiremock`, `localhost`, `api`, `web`, `worker`; `inbox`/`renew` detenidos durante Vitest para aislar cola BullMQ) | `vitest run --exclude infrastructure/commercial/verify-provision.test.cjs --no-file-parallelism --no-color` (con `apps/api/test`, `infrastructure/commercial`, `infrastructure/docker` y `scripts` montados `:ro`) | **`46/46` archivos aprobados · `837/837` pruebas aprobadas** (`0` fallos, `0` omitidas; `133.77 s`) | **Ejecutada** |
| **Escenarios históricos WireMock** | Contenedor `lumaaudit155-api-1` (`--profile simulation` completo) | `docker exec lumaaudit155-api-1 node /lab/lab.mjs test` | **`79/79` escenarios `PASS`** (`LUMAAUDIT155_FULL_REGRESSION_PASS`; contenedores detenidos al concluir) | **Ejecutada** |
| **Controles POSIX en nueva imagen** | Contenedor desechable `--network none --read-only --tmpfs` sobre `lumaescommercial:3c-identity-remediacion-02` | `node /workspace/commercial/verify-provision.test.cjs` (`SYNTHETIC_POSIX=1`) | **`13/13` controles `PASS`** (`repeat`..`marker`) | **Ejecutada** |
| **Laboratorio integral mTLS y `Rehydrate`** | Contenedores independientes (`pg0`, `pg1`, `pg2`, `mlfake`, `egress-real`, `egress-proc`) + scripts `.ps1` | [`pruebas-integrales-mtls.md`](pruebas-integrales-mtls.md) (`run-e2e-rem02.ps1`) | **`ALL_E2E_REM02_PASS`**: `verify-identity-3c.cjs`, mTLS `server.cjs`, `scope-review --held`, `rekey` block, `STOP`, `Rehydrate` y `3/3` guardas `.ps1` | **Ejecutada** |
| **Comprobaciones visuales UI generales** | N/A (sin modificaciones funcionales en `apps/web`) | Validación visual general Chromium `1366x768` / `390x844` | **`60/60` aprobadas** (`favicon` menor diferido) | **Heredada** (UI sin cambios) |

> [!NOTE]
> El conteo de **`837`** pruebas en **`46`** archivos (`lumaaudit155`, Linux) incluye todas las migraciones históricas (`44` → `811`/`819`, `45` → `827`, `46` → `835` tras auditoría 3C, y `46` → `837` tras incorporar los bloques completos de remediación en [`oauth-candidate-audit-3c.test.ts`](../../../../apps/api/test/oauth-candidate-audit-3c.test.ts)). No se registraron solicitudes reales hacia Mercado Libre.
