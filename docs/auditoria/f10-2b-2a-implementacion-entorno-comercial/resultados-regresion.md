# F10.2B.2A · Resultados de regresión completa

Todas las comprobaciones descritas se ejecutaron después del último cambio funcional en el repositorio (`infrastructure/commercial/*`, `apps/web/lib/ml-integration*` y `apps/api/test/commercial-environment.test.ts`), sobre el proyecto de auditoría aislado `lumaaudit141` y el entorno privado `lumb2aprivate`, conservando intactos `lumaf12local`, `lumaes-manager`, `lumaui102`, `Guacamole` y `rem.lumaes.store`.

## Resumen de suite del monorepo y regresión histórica

| Verificación | Alcance exacto | Resultado |
|---|---|---|
| Instalación bloqueada offline | `pnpm install --offline --frozen-lockfile --strict-peer-dependencies` en contenedor `--network none` | Aprobado (código `0`) |
| Prisma Generate + Build | `prisma generate` + `pnpm -r build` (incluye Next.js `16.4.6` en `lumaaudit141`) | Aprobado (`compile`, código `0`) |
| Typecheck | 7 proyectos del workspace (`pnpm -r typecheck`) | Aprobado (código `0`) |
| Lint | `eslint apps packages tests` | Aprobado (código `0`) |
| Suite automatizada Vitest | `42` archivos de prueba (`41` base + `commercial-environment.test.ts`) | **`42 passed (42)` archivos, `765 passed (765)` pruebas (`136.71s`)** — `758` base + `7` nuevas, `0` omitidas, `0` relajadas |
| Escenarios históricos | Suite completa de escenarios `A` hasta `guia-rechazada` | **`79` / `79` aprobados** |
| Regresión BFF e integridad SQL | `seed empty`, `seed normal`, `bff` (`f12-bff.cjs`), `check` (`frontend-testing.ps1`), `f12` + `probe` (`f12-bff.cjs pieces`) | `BFF 200 400 404 403 401 OK`, `Chromium BFF SQL OK normal 54`, `Board 60 50 10 ... F126 BFF OK` |
| Disponibilidad UI v01 a v18 | Playwright (`scripts/f12-visual.cjs` en `lumaaudit141-browser:test`) sobre semilla `normal` (1366×768 y 390×844, `light`/`dark`) | `matrix 1366 light 15`, `matrix 1366 dark 15`, `matrix 390 light 15`, `matrix 390 dark 15`, **`results 60 0 52 0`** (código `0`) |

> Nota operativa sobre UI visual: una ejecución previa lanzada inmediatamente después de cargar el tablero `f12` (60 pedidos de piezas) reportó desajuste esperado en las 5 rutas asociadas al conjunto `normal` y cierre `/login`; tras restaurar explícitamente la semilla `normal` (`-Phase seed`), la matriz visual completa superó las `60/60` comprobaciones y `52/52` respuestas HTTP 200.

## Cobertura verificada dentro de Vitest (`765 passed`)

- **Autenticación y sesión administrativa (F04):** `tests/integration/admin.test.ts`, `apps/api/test/admin-outage.test.ts`.
- **OAuth y laboratorio (F05 / F10.2A.2):** `apps/api/test/oauth.test.ts`, `apps/api/test/private-flow.test.ts`.
- **Custodia criptográfica y mercado (F06 / F08):** `apps/api/test/vault.test.ts`, `apps/api/test/market.test.ts`, `apps/api/test/network.test.ts`.
- **Receptor de notificaciones y trabajos de lectura (F07 / F10.2A.2):** `apps/api/test/inbox.test.ts`, `apps/api/test/read-job.test.ts`.
- **Motor F13.1 y ventas autónomas F13.2:** `apps/api/test/operational.test.ts`, `apps/api/test/autonomous-sales.test.ts`, `apps/api/test/decision.test.ts`, `packages/database/test/foundation.test.ts`.
- **Interfaces v01–v18 y contratos web:** las 24 suites `apps/web/lib/*.test.ts` (incluyendo la nueva prueba de presentación comercial de 7 estados en `ml-integration.test.ts`).
- **Reglas de entorno comercial F10.2B.2A:** las 6 nuevas pruebas en `apps/api/test/commercial-environment.test.ts`.

## Conservación de línea base estructural

- Migraciones Prisma en `packages/database/prisma/migrations`: **`18`** carpetas conservadas sin modificaciones.
- Extensiones SQL versionadas en `packages/database/extensions/`: **`f131.sql`** (2973 bytes) y **`f132.sql`** (1892 bytes) conservadas sin alteraciones.
- Restricción `market_disabled` en `MarketConnection`: conservada intacta.
