# Inventario F08

Modificados

- CHANGELOG.md
- docs/PROJECT_STATUS.md
- docs/HANDOFF.md
- packages/database/prisma/schema.prisma

Nuevos de implementación

- apps/api/src/market/client.ts
- apps/api/src/market/schemas.ts
- apps/api/src/market/connection.ts
- apps/api/test/market.test.ts
- packages/database/prisma/migrations/202612120003_market_connections/migration.sql

Además, 15 informes en docs/auditoria/f08-adaptador-mercadolibre y su archivo de intercambio f08-adaptador-mercadolibre.zip. Se utilizan Node, Prisma, Redis, Vitest, configuración y PKCE existentes sin dependencias añadidas. Sin cambios en lockfile, pantallas, rutas expuestas, Compose, worker, renew ni migraciones anteriores. Ningún commit o etiqueta.

Para recuperar el estado de código anterior, conservar primero las modificaciones locales y comparar de forma selectiva los cuatro archivos con d29a5e2. Mantener los archivos nuevos separados de esa revisión. No aplicar una reversión global.
