# Pruebas funcionales y regresión completa

## 1. Resultados ejecutados después del último cambio funcional

Todas las comprobaciones siguientes se ejecutaron dentro del entorno privado sintético `lumaaudit155` tras la última edición funcional del código y las pruebas:

| Comprobación | Alcance exacto | Resultado observado | Estado frente al cambio |
|---|---|---|---|
| **Build Docker + monorepo (`-Action build`)** | Compilación completa de `@lumaes/config`, `@lumaes/contracts`, `@lumaes/shared`, `@lumaes/database` (Prisma generate sobre **18 migraciones**), `next build` (`@lumaes/web` Next.js `16.4.6`), `apps/api`, `apps/worker` e imagen Chromium `lumaaudit155-browser:test`. | Salida `0` | Actual (post último edit) |
| **Typecheck (`pnpm typecheck`)** | 7 paquetes del workspace (`config`, `contracts`, `shared`, `database`, `web`, `api`, `worker`). | 7/7 aprobados (`0` errores) | Actual (post último edit) |
| **Lint (`pnpm lint` / `eslint apps packages tests`)** | Todo el código TypeScript/React/tests en `apps`, `packages` y `tests`. | `0` errores, `0` advertencias | Actual (post último edit) |
| **Suite Vitest (`-Action test`)** | `pnpm exec vitest run --exclude infrastructure/commercial/verify-provision.test.cjs --no-file-parallelism` contra PostgreSQL `lumaes_test` y extensión `f1371a.sql` aplicada (`F1371A_EXTENSION_OK privileges=t,f,f,f,f,f`). | **44 archivos aprobados (44)**, **811 pruebas aprobadas (811)** (`800` heredadas + `8` en `api-usage.test.ts` + `3` en `api-usage-monitor.test.ts`, además de la aserción ampliada en `integration-monitor.test.ts`), `0` omitidas. | Actual (post último edit; excluye el script comercial `verify-provision.test.cjs` por diseño de `-Action test`) |
| **Escenarios históricos de laboratorio (`-Action scenarios`)** | `node /lab/lab.mjs test` en `lumaaudit155-api-1`. | **79/79** escenarios `PASS` | Actual (post último edit) |
| **Monitor OAuth/concurrencia Chromium (`-Action monitor`)** | `node /workspace/scripts/monitor.cjs` (`lumaaudit155-browser:test`). | **14 escenarios** OAuth Chromium + concurrencia (`60/60` efectos, `0` errores) aprobados. | Actual (post último edit) |
| **Validación de caída API (`503 unavailable`)** | Detención controlada de `lumaaudit155-api-1` probando `/api/admin/sales` (`-Action outage`) y `/api/admin/api-usage?preset=last30`. | Ambos endpoints respondieron `HTTP 503` con `{"error":"unavailable"}`. | Actual (post último edit) |
| **Matriz visual heredada (`scripts/f12-visual.cjs`)** | Rutas administrativas en `1366x768` y `390x844`, tema claro y oscuro. | `results 60 0 52 0` (**60 aprobadas**, `0` fallos). | Actual (post último edit) |
| **`scripts/frontend-check.cjs -Data empty` y `-Data normal`** | Arranque, SSR, login OWNER, BFF y datos SQL sintéticos (`0` / `54` pedidos). | `Chromium BFF SQL OK empty 0` y `Chromium BFF SQL OK normal 54` aprobados. | Ejecutado sobre imagen previa al retiro del import sin uso y reemplazo regex de ESLint |
| **Validación E2E F13.7.1A Chromium (`f1371a-visual.cjs`)** | Modos `empty` y `active`: conciliación KPI ↔ `byEndpoint`, presets `Hoy`/`Ayer`/`Últimos 7 días`/`Mes actual`/`Personalizado`, paginación, filtros de errores `5xx` e inciertos, contraste claro/oscuro, teclado, móvil `390px` y ausencia de recorte tabular en `1366px`. | `F1371A_VISUAL_EMPTY_OK` y `F1371A_VISUAL_ACTIVE_OK` (`0` errores de consola/red). | Ejecutado tras todos los cambios de UI/BFF/SQL; previo únicamente a quitar el import no usado en `admin-api-usage.ts`, sustituir `\x00-\x1f` por `hasControlChars` en `contracts/api-usage.ts` y ajustar la prueba `api-usage.test.ts` |

## 2. Cobertura funcional específica nueva (F13.7.1A)

- [apps/api/test/api-usage.test.ts](../../../apps/api/test/api-usage.test.ts) (**8 pruebas**): filtros inválidos/duplicados/rutas con IDs numéricos, límites `today`/`yesterday`/cambio de año en `America/Mexico_City`, conciliación exacta sobre 22 eventos sin doble contabilización y preservación de `HTTP 200` + rechazo local, evento `23:30` México asignado a `Ayer`, aislamiento por negocio e instalación + paginación + `api_audit_fallback`, cálculo de media/mediana/P95 + estado vacío, rechazo de métodos/cabeceras/entorno y verificación en vivo contra PostgreSQL con rol `lumaes_audit_ro`, rechazo de sesión revocada y `503` ante error de BD.
- [apps/web/lib/api-usage-monitor.test.ts](../../../apps/web/lib/api-usage-monitor.test.ts) (**3 pruebas**): construcción y rechazo de borradores de filtro, decodificación estricta con `pendingOAuthIncident` activo y rechazo de alteraciones (`commercial: true`, `readOnly: false`, campos extra), mapeo de errores `401`/`403`/`405`/`504` y preservación de rutas normalizadas `/oauth/token` y `/messages/packs/{pack}/sellers/{seller}` en `sanitizeUiEndpoint`.
- [apps/web/lib/integration-monitor.test.ts](../../../apps/web/lib/integration-monitor.test.ts): ampliada validación de `?vista=consumo` → `'apiUsage'`.

## 3. Hallazgos detectados y corregidos durante pruebas

1. **Privilegio de columna SQL bajo `lumaes_audit_ro`:** Resuelta la obtención del identificador de `"MarketConnection"` antes de `SET LOCAL ROLE lumaes_audit_ro`.
2. **Falso positivo BFF sobre `"code"`:** Ajustado el filtro antirefugio en [route.ts](../../../apps/web/app/api/admin/api-usage/route.ts) para permitir `pendingOAuthIncident.code` sin permitir claves ni valores de códigos OAuth ni tokens reales.
3. **Aritmética de prueba unitaria:** Ajustada la aserción esperada de `httpSuccess` (`7`) y `httpErrors` (`5`) en `api-usage.test.ts` tras verificar en ejecución real que `12` confirmadas en `last30` = `7` (`200`) + `5` (`401/403/429/500/503`).
4. **Compatibilidad Windows PowerShell 5.1 en harness:** Corregidas invocaciones en `scripts/frontend-testing.ps1` (`utf8NoBOM`, `[Convert]::ToHexString`, comillas en `--format` y probe `-Action outage`) sin alterar su semántica.
