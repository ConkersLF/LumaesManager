# Resultados de verificación, pruebas focalizadas y estrategia de regresión

## 1. Ambiente de ejecución y verificación del comando de `preparacion-3c.md`

- Variables aplicadas: `APP_ENV=testing`, `RESOURCE_ENV=testing`, `ML_MODE=disabled`.
- **Corrección al comando de `preparacion-3c.md` (Windows PowerShell desde la raíz):**
  ```powershell
  $env:APP_ENV='testing'
  $env:RESOURCE_ENV='testing'
  $env:ML_MODE='disabled'
  .\node_modules\.bin\vitest.cmd run apps/api/test/commercial-environment.test.ts -t 'F10.2B.3B.3C|clasifica sin habilitar|aísla el inventario|valida estrictamente scopes'
  ```
- Al ejecutar `commercial-environment.test.ts` **sin filtro `-t`** directamente en Windows host, fallan `3/48` pruebas heredadas por ausencia de `process.getuid()` (`common.cjs:14`) al no ser un entorno POSIX. La suite completa requiere ejecutarse dentro del contenedor Linux (`lumaaudit155`).

## 2. Pruebas ejecutadas en esta auditoría (tras la última edición de pruebas)

| Comprobación | Entorno | Resultado observado | Observaciones |
|---|---|---|---|
| **Vitest focalizada (`preparacion-3c.md` corregida)** | Host Windows | **`17 passed | 31 skipped (48)`** (`278 ms`, `exit 0`) | Cubre `8` casos de `3C`, `7` `clasifica`, `1` `aísla` y `1` `valida estrictamente` |
| **Vitest completa de `commercial-environment.test.ts`** | Host Windows | `45 passed | 3 failed (48)` (`exit 1`) | Fallan únicamente los 3 casos de `common.file`/`loadSecrets` por `process.getuid` en Win32 |
| **Suite independiente `oauth-granular-audit-3c.test.ts`** | Host Windows | **`6 passed (6)`** (`262 ms`, `exit 0`) | 100% portable |
| **`pnpm.cmd typecheck`** (`7` paquetes) | Host Windows | **`0` errores** (`exit 0`) | Post-edición de pruebas |
| **`pnpm.cmd lint`** (`eslint apps packages tests`) | Host Windows | **`0` errores** (`exit 0`) | Post-edición de pruebas |
| **Suites afectadas en Linux real (`lumaaudit155`, Postgres + Redis + WireMock + `oauthfake`)** (`--no-file-parallelism`) | Contenedor Linux `lumaaudit155` | **`6/6` archivos y `213/213` pruebas aprobadas** (`19.34 s`, `exit 0`) | Incluye: `commercial-environment.test.ts` (`48/48`), `oauth-granular-audit-3c.test.ts` (`6/6`), `oauth.test.ts`, `market.test.ts`, `vault.test.ts` y `network.test.ts` |
| **Sonda SQL de `scope-review.cjs`** (`PostgreSQL 18`, `TEMP TABLE` + `ROLLBACK`) | `lumaaudit155-postgres-1` | **Aprobada** (`SQL_PROBE_EXIT=0`) | `1` fila en `PREPARACION`, `0` en `AUTORIZACION_PUNTUAL` y `stopped = true` |
| **Restauración del laboratorio `lumaaudit155`** | Docker Windows | **`STOP_EXIT=0`** (`exited(7)`) | Sin residuos ni volúmenes alterados |

## 3. Línea base heredada conservada y decisión sobre regresión completa

De las **`819`** pruebas base en `44` archivos reportadas por Codex en `49421b6`:
- **`207`** pruebas pertenecientes a `5` archivos afectados del dominio OAuth/comercial/seguridad/red fueron **re-ejecutadas y aprobadas (`207/207`)** dentro de `lumaaudit155` junto con **`6`** nuevas pruebas independientes (`oauth-granular-audit-3c.test.ts`, total **`213/213` en `6` archivos**).
- **`612`** pruebas de `39` archivos no modificados (dominio UI, catálogo, reglas F11/F12, worker, consumo API), los **`79/79` escenarios WireMock**, las **`60/60` comprobaciones visuales Chromium** y los **`13/13` controles POSIX** permanecen **heredados** sin necesidad de repetición completa ni reconstrucción de imágenes Docker, dado que **no se modificó ninguna línea de código funcional comercial, de aplicación, Prisma ni Dockerfile**.
