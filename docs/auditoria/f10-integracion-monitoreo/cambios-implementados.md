# Inventario de F10 sobre F09

Archivos existentes modificados

- CHANGELOG.md
- docs/HANDOFF.md
- docs/PROJECT_STATUS.md
- apps/api/src/market/client.ts
- apps/api/src/market/connection.ts
- apps/api/src/market/sales.ts

Archivos nuevos

- apps/api/src/market/network.ts
- apps/api/src/market/operations.ts
- apps/api/test/network.test.ts
- scripts/monitor.cjs
- scripts/quarantine-restore.sql
- infrastructure/docker/Dockerfile.monitor

Además se entregan estos 26 informes en docs/auditoria/f10-integracion-monitoreo y el ZIP de intercambio. sales.ts ya era un archivo local de F09 sin seguimiento. Para recuperar selectivamente la versión anterior deben utilizarse las fuentes preservadas de F09, dado que HEAD todavía corresponde a F08.1.

Sin cambios en el lockfile ni dependencias nuevas de ejecución habitual. Se usaron módulos nativos de Node, Prisma, ioredis y BullMQ existentes. El runner instala únicamente en su imagen Chromium, fuentes, herramientas NSS y playwright-core 1.57.0 para ensayar un navegador con CA privada. Requiere OpenSSL. No se instalaron dependencias globales en el host.
