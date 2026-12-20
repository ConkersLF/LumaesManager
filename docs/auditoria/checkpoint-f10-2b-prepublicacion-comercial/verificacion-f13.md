# Verificación e integridad de F13.1 y F13.2 en el historial Git

Se comprobó mediante `git diff --name-status ebc11e8b8910b20bcb8043de04d824310dd5c985..69273a0f678f515f7ef70806403a71b573ce8b02` y `git ls-tree -r --name-only HEAD` que **todos los artefactos de F13.1 y F13.2 ya formaban parte del historial de Git** desde el commit padre `69273a0f678f515f7ef70806403a71b573ce8b02` (`117` archivos cambiados respecto al décimo checkpoint `ebc11e8b`), conservándose íntegramente sin alteraciones en `d663daf`.

## 1. Artefactos F13.1 y F13.2 ya versionados en `69273a0f` (`HEAD^`)

- **Backend y API (`6` archivos en diff código/pruebas desde `ebc11e8b`):**
  - [apps/api/src/main.ts](file:///D:/Desarrollo/LumaesManager/apps/api/src/main.ts) (`M`)
  - [apps/api/src/market/sales.ts](file:///D:/Desarrollo/LumaesManager/apps/api/src/market/sales.ts) (`M`)
  - [apps/api/src/operational.ts](file:///D:/Desarrollo/LumaesManager/apps/api/src/operational.ts) (`A`)
  - [apps/api/test/autonomous-sales.test.ts](file:///D:/Desarrollo/LumaesManager/apps/api/test/autonomous-sales.test.ts) (`A`, `21` pruebas en Vitest)
  - [apps/api/test/operational.test.ts](file:///D:/Desarrollo/LumaesManager/apps/api/test/operational.test.ts) (`A`, `13` pruebas en Vitest)
  - [apps/web/app/api/admin/operational/route.ts](file:///D:/Desarrollo/LumaesManager/apps/web/app/api/admin/operational/route.ts) (`A`)
- **Extensiones SQL versionadas (`2`):**
  - [packages/database/extensions/f131.sql](file:///D:/Desarrollo/LumaesManager/packages/database/extensions/f131.sql) (`SHA-256 LF = f52a11b0997408a1aa0444b8232bc04e187288440b678e29956e2e3849f199e8`)
  - [packages/database/extensions/f132.sql](file:///D:/Desarrollo/LumaesManager/packages/database/extensions/f132.sql) (`SHA-256 LF = 51d6e67b22bda9eb0f44e1fe3e11feb51bd6541158b7f8b78b8f0218bf84c7ed`)
- **Scripts operativos y pruebas privadas F13 (`14`):**
  - F13.1 (`3`): `scripts/f131-extension.ps1`, `scripts/f131-proof.cjs`, `scripts/f131-proof.ps1`.
  - F13.2 (`11`): `scripts/f132-admin.cjs`, `scripts/f132-agent.cjs`, `scripts/f132-broker.cjs`, `scripts/f132-check.cjs`, `scripts/f132-cut.ps1`, `scripts/f132-extensions.ps1`, `scripts/f132-fixture.ps1`, `scripts/f132-prepare.ps1`, `scripts/f132-provider.cjs`, `scripts/f132-queue-check.cjs`, `scripts/f132-run.ps1`.
- **Auditorías versionadas en `69273a0f` (`72` archivos en `docs/auditoria/`):**
  - `f13-1-principal-operativo-independiente/` (`24` docs)
  - `f13-2-procesamiento-autonomo-ventas/` (`30` docs)
  - Consolidación de checkpoint `f12-6-1-checkpoint-frontend-personalizaciones/` (y actualizaciones `CHANGELOG.md`, `HANDOFF.md`, `PROJECT_STATUS.md`).

## 2. Separación estricta frente al entorno comercial inicial

- Los manifiestos [compose.commercial.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.yaml) **no** instalan `f131.sql` ni `f132.sql` ni incluyen agentes autónomos ni trabajadores `F13`, manteniendo `F13.3` pausada y sin activación comercial.
- Las `18` migraciones Prisma en `packages/database/prisma/migrations/` permanecen sin modificación ni compresión (`MIGRATION_COUNT=18`), conservando `CONSTRAINT market_disabled CHECK(kind='contract')`.
