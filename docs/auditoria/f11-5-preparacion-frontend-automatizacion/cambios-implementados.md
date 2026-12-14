# F11.5 · cambios implementados

## Archivos funcionales y de prueba

- apps/api/src/market/catalog.ts incorpora validación, operaciones y paginación de catálogo.
- apps/api/src/market/admin-tools.ts reúne consultas, filtros y operaciones de plantilla.
- apps/api/src/market/decision.ts comparte la proyección de decisiones y selecciona la versión efectiva.
- apps/api/src/market/decision-engine.ts valida el lenguaje limitado y reutiliza render.
- apps/api/src/market/fixture-provider.ts reutiliza el simulador HTTPS bajo requireTesting.
- apps/api/test/send-provider.ts reexporta el proveedor único para las pruebas previas.
- apps/api/test/private-flow.test.ts incorpora 24 pruebas y verificaciones adicionales de aislamiento.
- apps/web/lib/catalog-bff.test.ts agrega cuatro pruebas de errores del BFF.
- packages/contracts/src/index.ts expone tipos de transporte.
- packages/database/prisma/schema.prisma y migrations/202612140001_admin_templates/migration.sql amplían el registro de versiones y sus índices.
- scripts/frontend-data.cjs genera perfiles bajo el mecanismo existente.
- scripts/catalog-check.cjs incorpora verificaciones administrativas y la extensión previa de F11.3.

Se actualizan CHANGELOG.md, docs/PROJECT_STATUS.md y docs/HANDOFF.md. Sin cambios a componentes visuales, BAT, servicios comerciales, configuración de red del propietario ni lockfile.
