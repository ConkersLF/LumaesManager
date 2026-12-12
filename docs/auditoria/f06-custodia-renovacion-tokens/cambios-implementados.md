# Inventario del parche

Base 9557e09b597b6fd5483e67db65754cfa0433718f más F05 pendiente de Git. Se partió de 239 archivos seleccionados, incluidos los documentos y el código F05. El BAT local, capturas, entornos y entregas ZIP quedaron fuera.

## Ampliados

- apps/api/src/oauth.ts
- apps/api/src/admin-auth.ts
- apps/api/src/main.ts
- infrastructure/oauth/provider.mjs
- packages/database/prisma/schema.prisma
- CHANGELOG.md
- docs/HANDOFF.md
- docs/PROJECT_STATUS.md

## Nuevos

- apps/api/src/vault.ts
- apps/api/src/renew.ts
- apps/api/test/vault.test.ts
- apps/web/app/auth/mercadolibre/connection/route.ts
- infrastructure/docker/compose.vault.yaml
- packages/database/prisma/migrations/202612120001_fixture_vault/migration.sql

Además se entregan los catorce informes y el ZIP de intercambio. Sin dependencias nuevas, cambios de lockfile, edición de las seis migraciones, pantallas ni catálogo comercial. Se conserva el receptor de descarte F05 y su suite. El renovador es un proceso independiente de la misma imagen, sin trabajos que lleven secretos. Las ampliaciones del proveedor están acotadas al laboratorio.
