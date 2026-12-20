# F13.7.1A · Monitor de consumo API en modo informativo

**Fecha:** 18 de diciembre de 2026  
**Ambiente implementado y verificado:** Privado y sintético (`APP_ENV=testing`, `ML_MODE=disabled`, `FRONTEND_TEST=private`, base aislada `lumaes_test` en `lumaaudit155`).  
**Estado comercial:** `lumaescommercial` intacto en `PREPARACION`, generación `1`, `stopped = false`, cero tokens custodiados, mediador detenido y sin nuevas llamadas externas.

## Objetivo cumplido

Se implementó y validó un monitor administrativo de solo lectura para auditar el consumo sintético de la API de Mercado Libre bajo `Integración Mercado Libre → Consumo API` (`/integracion/mercadolibre?vista=consumo`). El monitor distingue estrictamente respuestas externas confirmadas, rechazos locales posteriores a `HTTP 200`, bloqueos previos al envío, resultados inciertos, observaciones internas y registros `fallback`, manteniendo cero operaciones comerciales activas y cero botones de autorización, renovación o consulta externa.

## Resultados clave

- **Separación de fuentes y bases de datos:** El módulo administrativo usa `public."ApiUsageAudit"` en `lumaes_test` con restricciones `CHECK (environment = 'testing')` y `CHECK (synthetic = true)` sin tocar la base comercial `quarantine` ni su esquema SQL (`public.api_audit`), conservando intactas las **18 migraciones Prisma** y las extensiones `f131.sql` / `f132.sql`.
- **Rol SQL de solo lectura:** Se definió el rol `lumaes_audit_ro` (`NOLOGIN`, sin privilegios de escritura) invocado mediante `SET TRANSACTION READ ONLY` y `SET LOCAL ROLE lumaes_audit_ro` dentro de `fetchApiUsageReportFromDb`.
- **Conciliación exacta sin doble contabilización:**
  - Sobre el conjunto sintético representativo de `last30` (`21` eventos en ventana, `22` en base contando `45d`): **12** externas confirmadas (`component='egress_mediator' AND http_status IS NOT NULL`), **7** `HTTP 200` (incluyendo **2** rechazos locales posteriores `scope_unexpected` / `scope_invalid` emparejados sin sumar dos consumos), **5** errores HTTP externos (`401`, `403`, `429`, `500`, `503`), **3** bloqueadas antes del egreso, **2** inciertas y **4** observaciones internas (`oauth` / `oauth_internal`) con costo externo `0`.
  - Los indicadores globales concuerdan aritméticamente con la tabla agrupada por endpoint normalizado.
- **Límite del proveedor y postura:** Muestra explícitamente `Límite del proveedor: no acreditado` sin inventar cuotas ni porcentajes, junto con la postura de solo lectura (`PREPARACION`, `Integración no autorizada`, `Ausencia de tokens custodiados (0)`, `Mediador detenido`, incidencia OAuth pendiente).
- **Regresión y pruebas tras el último cambio funcional:**
  - `pnpm build` (incluyendo `@lumaes/contracts`, `@lumaes/database` y `next build` en `@lumaes/web`), `pnpm typecheck` (7 proyectos) y `pnpm lint` (`0` errores, `0` advertencias): aprobados.
  - Vitest en PostgreSQL real (`--exclude infrastructure/commercial/verify-provision.test.cjs`): **44 archivos aprobados, 811 pruebas aprobadas** (`800` heredadas + `11` nuevas F13.7.1A en `api-usage.test.ts` y `api-usage-monitor.test.ts`, además de los casos ampliados en `integration-monitor.test.ts`).
  - **79 escenarios históricos de laboratorio** (`/lab/lab.mjs test`) y **14 escenarios OAuth/concurrencia en Chromium** (`monitor.cjs`): aprobados.
  - **60 comprobaciones visuales heredadas** (`f12-visual.cjs`, desktop `1366` + móvil `390`, tema claro/oscuro) y **pruebas `503 unavailable`** por caída de API (`/api/admin/sales` y `/api/admin/api-usage`): aprobadas.
  - Validación visual específica F13.7.1A en Chromium (`f1371a-visual.cjs` en `empty` y `active` + 5 capturas saneadas): aprobada antes de la limpieza no funcional de ESLint y pruebas.

## Navegación documental

- [Arquitectura](arquitectura-monitor.md) · [Fuente de datos](fuente-datos.md) · [Clasificación](clasificacion-eventos.md) · [Indicadores](indicadores.md) · [Conciliación](conciliacion-consumo.md)
- [Seguridad y permisos](seguridad-y-permisos.md) · [Diseño UI/UX](diseno-ui-ux.md) · [Pruebas funcionales](pruebas-funcionales.md) · [Pruebas de seguridad](pruebas-seguridad.md)
- [Validación visual](validacion-visual.md) · [Instrucciones de visualización](instrucciones-visualizacion.md) · [Archivos modificados](archivos-modificados.md) · [Estado comercial protegido](estado-comercial-protegido.md) · [Pendientes](pendientes.md)
