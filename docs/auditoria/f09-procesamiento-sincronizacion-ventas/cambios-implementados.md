# Cambios F09

Modificados

- CHANGELOG.md
- docs/PROJECT_STATUS.md
- docs/HANDOFF.md
- packages/database/prisma/schema.prisma
- apps/api/src/market/client.ts
- apps/api/src/market/connection.ts

Nuevos

- apps/api/src/market/sales.ts
- apps/api/test/sales.test.ts
- packages/database/prisma/migrations/202612120004_sales/migration.sql

Además se entregan 19 informes y un ZIP de intercambio. Se amplió Market con contexto de ventas, cancelación y filtros temporales de búsqueda. Sales concentra recepción, reserva, consumidor, proyecciones, cursores y diagnóstico interno. Se reutilizan Prisma, Node, BullMQ y Vitest sin añadir dependencias. No se cambió el frontend, el worker histórico, los contratos del laboratorio, los perfiles de despliegue ni las migraciones previas.

La referencia para recuperación selectiva es 9f33e53db97386dead646a129fdaddcac2ae6320. Preservar los cambios locales antes de comparar cualquier archivo. Sin commit ni etiqueta de F09.
