# F10.2B.2A.1 · Estrategia de integración futura del panel completo

Propuesta técnica para incorporar progresivamente las **18 interfaces administrativas existentes** (`v01`–`v18` en [apps/web](file:///D:/Desarrollo/LumaesManager/apps/web)) sobre infraestructura comercial sin crear una segunda aplicación paralela, sin importar datos sintéticos, sin eliminar `market_disabled` en esta fase y sin implementar todavía lecturas de ventas reales.

## Arquitectura de convergencia progresiva

```
[manager.lumaes.store] -> [BFF Next.js apps/web (v01–v18)]
                                  | (mTLS + sesión OWNER + scope comercial)
                                  v
                     [API modular apps/api]
                       |               |
       (solo lecturas aprobadas)    (aislado en red egress)
                       v               v
             [PostgreSQL comercial]  [egress.cjs -> api.mercadolibre.com]
```

## Mapeo de componentes y brechas a resolver en fases futuras

1. **Componentes y contratos BFF reutilizables (sin duplicar UI):**
   - Contratos tipados en [packages/contracts](file:///D:/Desarrollo/LumaesManager/packages/contracts/src/contracts.ts) (`LabOrderSummary`, `LabDashboardSummary`, `AdminSales`, etc., renombrando o abstraiendo el origen `source: 'contract' | 'commercial'` en una fase posterior autorizada) y vistas administrativas `v01`–`v18` junto a los adaptadores puros de [ml-integration.ts](file:///D:/Desarrollo/LumaesManager/apps/web/lib/ml-integration.ts) (incluyendo ya `CommercialQuarantinePresentation` y `MlApiConsumptionSummary`).
2. **Restricciones actuales de `APP_ENV` (`packages/config` y SSR):**
   - [packages/config/src/index.ts](file:///D:/Desarrollo/LumaesManager/packages/config/src/index.ts) exige `ML_MODE=disabled` y [ml-integration.ts](file:///D:/Desarrollo/LumaesManager/apps/web/lib/ml-integration.ts) (`isMlIntegrationAuthorizedServer`) limita `/integracion/mercadolibre` a `APP_ENV=testing` + `host: web:3000`. La transición futura introducirá un perfil explícito (`APP_ENV=commercial`) manteniendo apagados los endpoints de laboratorio (`/api/lab/*` y semilla sintética excluidos de la compilación comercial).
3. **Dependencia de `MarketConnection` y conservación de `market_disabled`:**
   - La tabla Prisma `MarketConnection` conserva `CONSTRAINT market_disabled CHECK(kind='contract')`. Mientras dure `F10.2B.2A`/`2B`/`3`, las credenciales reales permanecen exclusivamente en `quarantine.flows` (`v2.<kid>`). Solo una migración aditiva expresamente autorizada en `F13.3+` proyectará una conexión validada con ámbito restringido.
4. **Separación estricta de bases e identidad administrativa:**
   - Nunca migrar datos de `lumaf12local` ni `lumaaudit*` a la base comercial. El contenedor comercial parte con tablas de negocio vacías. La autenticación `OWNER` unificará `panel_sessions` / sesiones administrativas Argon2id/scrypt con cookie host-only `Strict` y CSRF en `manager.lumaes.store`, manteniendo `/prepare` y `/callback` exclusivamente en `api.lumaes.store`.
5. **Adaptador comercial y mediador de egreso:**
   - El adaptador de lectura (`apps/api/src/market/client.ts` + `schemas.ts`) operará detrás del proceso mediador [egress.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/egress.cjs) habilitando de manera escalonada los endpoints por estado (`LECTURA_CONTROLADA` → `MONITOREO` → `OBSERVACION`), alimentando `api_audit` para el monitor futuro.
6. **Incorporación posterior de `F13` (`f131.sql` / `f132.sql`):**
   - Las extensiones `F13.1` y `F13.2` solo se instalarán sobre la base comercial cuando exista autorización expresa posterior (`F13.3+`), bajo colas dedicadas y con envío de mensajería y automatizaciones bloqueados hasta validación humana integral.
