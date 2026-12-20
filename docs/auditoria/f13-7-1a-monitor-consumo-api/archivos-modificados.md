# Archivos creados y modificados en F13.7.1A

Checkpoint base preservado sin alteración: `checkpoint-f10-2b-prepublicacion-comercial` (`d663dafeca42dd5b4b6214a7779bf5c6a30de5d3`, árbol `63a0f9552b0d13a8f459d89bc6a62f5c1dae65dd`), junto con todas las modificaciones heredadas de `F10.2B.2B` a `F10.2B.3B.3B`.

## Archivos nuevos de producto, SQL y pruebas (`11`)

| Archivo | Propósito | SHA-256 |
|---|---|---|
| [f1371a.sql](../../../packages/database/extensions/f1371a.sql) | Tabla `public."ApiUsageAudit"`, restricciones sintéticas, índices y rol `lumaes_audit_ro` de solo lectura. | `9a3c913626dbba0cf49f2b89571ec38a1ad7395de042b851148dd28ac1497057` |
| [f1371a-extension.ps1](../../../scripts/f1371a-extension.ps1) | Instalador idempotente y verificador de privilegios `t,f,f,f,f,f` sobre PostgreSQL testing. | `2821da92adfebb53c9681313c281b2086204aab41faa29824ca60a6ef80810db` |
| [api-usage.ts](../../../packages/contracts/src/api-usage.ts) | Contratos estrictos en runtime (`readApiUsageReport`), validación de filtros y calendario `America/Mexico_City`. | `84cd5f6b51d08596403e5146d6c23e4f95d2ce1f55d5fd7761203e5146d6c23e` |
| [admin-api-usage.ts](../../../apps/api/src/admin-api-usage.ts) | Clasificador, conciliador, estadísticas P95, lectura con `lumaes_audit_ro` y endpoint `GET /admin/api-usage`. | `ce62ad43d186f4351b1569f9b3cbf278b9f10e3cbb04129b72face277bb6cb23` |
| [api-usage-fixtures.ts](../../../apps/api/src/api-usage-fixtures.ts) | Generador determinista de los 22 eventos sintéticos representativos. | `b3831ef9b2861be2309bfa6bdadad2dd5066e83e40d6e636797fcfeb379a45e4` |
| [api-usage.test.ts](../../../apps/api/test/api-usage.test.ts) | 8 pruebas unitarias y de integración real en PostgreSQL (`lumaes_audit_ro`, sesión revocada, fallo BD). | `a7c5797e64b8c9ec84423df2098e7d0224e2f243433f620d4b66e3b03b49de7d` |
| [route.ts](../../../apps/web/app/api/admin/api-usage/route.ts) | BFF Next.js `GET`-only con barreras de host, origen, sesión, contrato y fugas. | `ec0dd586e004cd7f1c5804d59144aed352e8a3bbb4911c33041aaaff76c6769a` |
| [api-usage-monitor.ts](../../../apps/web/lib/api-usage-monitor.ts) | Cliente BFF, decodificador estricto, tonos visuales y sanitizador `sanitizeUiEndpoint`. | `9b2b539cae9e5a9395b43b0f7147119268c31d47e62986d1535ac23078165235` |
| [api-usage-monitor.test.ts](../../../apps/web/lib/api-usage-monitor.test.ts) | 3 pruebas unitarias de cliente, contrato, errores HTTP y sanitización de rutas. | `d835cddce794370f3eaa9cba65ef7441b289712f7122b2fbf58c863a287646c3` |
| [ApiUsageCharts.tsx](../../../apps/web/components/ApiUsageCharts.tsx) | 5 gráficas responsivas con estados explícitos de ausencia de datos. | `e71e9dc090482eb37b743c2c32cac0e1249b95c8064353ffdd4deb101ccb121` |
| [ApiUsageMonitorClient.tsx](../../../apps/web/components/ApiUsageMonitorClient.tsx) | Interfaz completa de postura, filtros, KPIs, tabla/tarjetas por endpoint e historial paginado. | `cb8c1bc401bf13fa82df841fc8685a1c498a295f69484db64766c24eee184845` |

## Archivos existentes modificados para integración y compatibilidad (`7`)

| Archivo | Alcance del cambio (`diff --stat` verificado) | Motivo |
|---|---|---|
| [index.ts](../../../packages/contracts/src/index.ts) | `1` línea agregada | Exportar `@lumaes/contracts/src/api-usage`. |
| [main.ts](../../../apps/api/src/main.ts) | `2` líneas agregadas | Registrar `registerApiUsage(server, app.get(Dependencies).db)`. |
| [integration-monitor.ts](../../../apps/web/lib/integration-monitor.ts) | `5` líneas modificadas | Incluir pestaña `'apiUsage'` para `?vista=consumo`. |
| [integration-monitor.test.ts](../../../apps/web/lib/integration-monitor.test.ts) | `6` líneas agregadas | Validar `parseSafeIntegrationTab('consumo', ...)` → `'apiUsage'`. |
| [MercadoLibreIntegrationHub.tsx](../../../apps/web/components/MercadoLibreIntegrationHub.tsx) | `67` líneas modificadas | Incorporar 4.ª pestaña `Consumo API` y navegación por teclado. |
| [frontend-data.cjs](../../../scripts/frontend-data.cjs) | `23` líneas modificadas | Sembrar/limpiar `public."ApiUsageAudit"` en perfiles `normal` / `empty` (tolerante si la extensión aún no fue aplicada). |
| [frontend-testing.ps1](../../../scripts/frontend-testing.ps1) | Compatibilidad Windows PowerShell 5.1 | Reemplazo de `-Encoding utf8NoBOM`, `[Convert]::ToHexString`, comillas en `--format` y probe `-Action outage` para funcionar nativamente en Windows PowerShell 5.1 (conservando el `--exclude` heredado). |

## Preservación de elementos intactos

- Sin cambios en las **18 migraciones Prisma**, ni en [f131.sql](../../../packages/database/extensions/f131.sql) (`SHA-256: d663127376ed48837cc90c42de5230fa4d1af1ed725b1bd8b321bc628d7d30b7`), ni en [f132.sql](../../../packages/database/extensions/f132.sql) (`SHA-256: 357953e93c02f7e13a76b44788acf101b9587f07f392a836d4128adddfec1b0a`), ni en `pnpm-lock.yaml`, ni en código o configuración comercial.
- Entregables documentales y 5 capturas alojados en [docs/auditoria/f13-7-1a-monitor-consumo-api/](resumen.md) + archivo ZIP en `D:\Desarrollo\LumaesManager\docs\auditoria\intercambio\f13-7-1a-monitor-consumo-api.zip`.
