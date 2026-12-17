# F10.2B.2A · Inventario de implementación

Revisión del código efectivo en `D:\Desarrollo\LumaesManager` respecto a las restricciones de ambiente y separación comercial.

| Componente | Ruta | Restricción actual | Rol en F10.2B.2A |
|---|---|---|---|
| Política de configuración | `packages/config/src/index.ts` | Exige `ML_MODE=disabled`; rechaza `production` en `localResources()` | Conservado intacto para testing y desarrollo |
| OAuth de laboratorio | `apps/api/src/oauth.ts` | Fija `http://oauthfake:8080`, `http://web:3000/auth/mercadolibre/callback`, `F05_SECRET` | Conservado intacto; no reutilizado para producción |
| Inbox sintético F07 | `apps/api/src/inbox.ts` | Exige `APP_ENV=testing`, `F07_PROFILE=fixture`, `FixtureInbox` | Conservado intacto; separado del receptor comercial |
| Adaptador comercial base | `apps/api/src/market/client.ts` | `Controlled`, `guard()` exige `ML_MODE=disabled` y `testing` | Referencia de políticas URL/método/redirección |
| Operaciones y gateway | `apps/api/src/market/operations.ts` | Dominios `.test`, mTLS `proxy.contract.test`, sesiones `lumaes_session` | Referencia de retorno limpio `303` sin query params |
| Custodia F06 y F08 | `apps/api/src/vault.ts`, `apps/api/src/market/connection.ts` | `FixtureConnection` y `MarketConnection` con `market_disabled` | Conservados con `market_disabled` intacto |
| Autenticación OWNER | `apps/api/src/admin-auth.ts`, `apps/web/lib/admin-session.ts` | Argon2id, cookie `lumaes_session`, `x-lumaes-action` | Conservado para testing v01–v18 |
| BFF y ruta UI integración | `apps/web/app/integracion/mercadolibre/page.tsx`, `apps/web/lib/ml-integration.ts` | `notFound()` fuera de `testing`; agregado `getCommercialQuarantinePresentation` | Presentación tipada de 7 estados de cuarentena |
| Esquema Prisma y migraciones | `packages/database/prisma/schema.prisma` | 18 migraciones y extensiones `f131.sql` / `f132.sql` | Conservadas intactas sin alterar migraciones ni extensiones |
| Scripts locales y ensayos | `scripts/b2-trial.cjs`, `scripts/commercial-trial.cjs`, `scripts/local-https.cjs`, `scripts/frontend-testing.ps1` | Ensayos aislados y lanzador Windows con Chrome | `b2-trial.cjs` intacto; `commercial-trial.cjs` adaptado a `lumb2aprivate` |
| Infraestructura comercial | `infrastructure/commercial/*`, `infrastructure/docker/compose.commercial.yaml` | Proyecto `lumaescommercial`, DB `quarantine`, modo `PREPARACION` | Completado, endurecido y validado con pruebas sintéticas |
