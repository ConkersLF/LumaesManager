# Arquitectura del monitor de consumo API (F13.7.1A)

## Principio de separación de entornos y bases de datos

Durante la inspección previa se acreditó una separación física y lógica estricta entre dos aplicaciones en el repositorio:

1. **Entorno comercial mínimo (`infrastructure/commercial/`)**  
   - Ejecuta Node.js en contenedores propios (`lumaescommercial`), base PostgreSQL `quarantine`, esquema SQL comercial [schema.sql](../../../infrastructure/commercial/schema.sql) y mediador de egreso [egress.cjs](../../../infrastructure/commercial/egress.cjs) / [oauth.cjs](../../../infrastructure/commercial/oauth.cjs).
   - Almacena la tabla `public.api_audit` bajo restricciones estrictas de publicación cerrada (`ML_MODE=PREPARACION`, cero puertos publicados directamente al host y sin interfaz Next.js de analítica desplegada).
2. **Aplicación administrativa principal (`apps/web`, `apps/api`, `packages/*`)**  
   - Opera en ambiente de pruebas sintético (`APP_ENV=testing`, `ML_MODE=disabled`, `FRONTEND_TEST=private`) sobre PostgreSQL `lumaes_test` y los contratos compartidos de `@lumaes/contracts`.
   - Expone la navegación administrativa autenticada mediante cookie `lumaes_session` hacia el servicio interno `api:3001`.

**Decisión arquitectónica:** Para cumplir el aislamiento comercial (Secciones 5, 17 y 22), el monitor se construyó exclusivamente sobre la aplicación administrativa principal consumiendo la tabla aditiva `public."ApiUsageAudit"` de `lumaes_test`, modelada con fidelidad semántica respecto a `public.api_audit` de `infrastructure/commercial/schema.sql`, sin conectarse a `quarantine` ni modificar el despliegue comercial.

## Flujo extremo a extremo de una consulta de solo lectura

```mermaid
flowchart LR
    U["Navegador OWNER"] -->|"GET /integracion/mercadolibre?vista=consumo"| W["Next.js App (web:3000)"]
    U -->|"GET /api/admin/api-usage?preset=..."| BFF["BFF Route Handler\n(apps/web/app/api/admin/api-usage/route.ts)"]
    BFF -->|"1. Host/Origin/No x-* + parseApiUsageQuery\n2. Cookie + INTERNAL_KEY"| API["Fastify API (api:3001)\nGET /admin/api-usage"]
    API -->|"3. AdminSession OWNER + connId sintético"| DB["PostgreSQL (lumaes_test)"]
    DB -->|"4. SET TRANSACTION READ ONLY\nSET LOCAL ROLE lumaes_audit_ro"| RO["SELECT public.ApiUsageAudit"]
    RO -->|"5. aggregateApiUsageReport + readApiUsageReport"| API
    API -->|"6. JSON validado"| BFF
    BFF -->|"7. Antirefugio de claves/tokens + Cache-Control no-store"| U
```

## Capas implementadas

- **Extensión SQL aditiva:** [f1371a.sql](../../../packages/database/extensions/f1371a.sql) y aplicador idempotente [f1371a-extension.ps1](../../../scripts/f1371a-extension.ps1). Conserva intactas las **18 migraciones de Prisma** requeridas por `f131.sql` y `f132.sql`.
- **Contratos compartidos (`@lumaes/contracts`):** [api-usage.ts](../../../packages/contracts/src/api-usage.ts) reexportado en [index.ts](../../../packages/contracts/src/index.ts). Define tipos estrictos, validadores en tiempo de ejecución (`readApiUsageReport`), parsing estricto de query (`parseApiUsageQuery`) y límites temporales en `America/Mexico_City`.
- **Backend y fixtures (`apps/api`):**
  - [admin-api-usage.ts](../../../apps/api/src/admin-api-usage.ts): clasificación, conciliación sin doble contabilización, métricas estadísticas de latencia (`computeLatencyStats`), consulta de solo lectura `fetchApiUsageReportFromDb` y registro de ruta `registerApiUsage` en [main.ts](../../../apps/api/src/main.ts).
  - [api-usage-fixtures.ts](../../../apps/api/src/api-usage-fixtures.ts) e integración en [frontend-data.cjs](../../../scripts/frontend-data.cjs): población sintética determinista e idempotente (`ON CONFLICT (fixture_key) DO NOTHING`) o vacía (`empty`).
- **BFF Next.js (`apps/web/app/api/admin/api-usage/route.ts`):** Proxy estricto `GET`-only (`405` para `HEAD`, `POST`, `PUT`, `PATCH`, `DELETE`), verificación de entorno `FRONTEND_TEST=private`, bloqueo de host/origen/cabeceras inyectadas, validación de respuesta contra `readApiUsageReport`, barrera contra claves/tokens sensibles y conversión uniforme de errores internos a códigos HTTP saneados (`400`, `401`, `403`, `503`, `504`).
- **Interfaz administrativa (`apps/web`):** [ApiUsageMonitorClient.tsx](../../../apps/web/components/ApiUsageMonitorClient.tsx), [ApiUsageCharts.tsx](../../../apps/web/components/ApiUsageCharts.tsx), [api-usage-monitor.ts](../../../apps/web/lib/api-usage-monitor.ts) e integración como 4.ª pestaña `Consumo API` (`?vista=consumo`) en [MercadoLibreIntegrationHub.tsx](../../../apps/web/components/MercadoLibreIntegrationHub.tsx) y [integration-monitor.ts](../../../apps/web/lib/integration-monitor.ts).

## Integración futura con límites acreditados y entorno comercial

Cuando Mercado Libre acredite los identificadores granulares y límites oficiales de cuota, el contrato `providerQuota` (`accredited: false`, `dailyLimit: null`, `monthlyLimit: null`, `message`) permite habilitar dinámicamente umbrales reales desde configuración validada en servidor sin alterar la estructura del reporte ni las consultas de solo lectura.
