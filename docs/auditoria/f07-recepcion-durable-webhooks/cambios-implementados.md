# Inventario F07

Base 5ef8c0ae0d7a9f035ba8a3f825181f3d02397f88 más los cambios del propietario. La copia de ensayo incluyó 265 archivos, entre ellos los 259 del índice en su estado de trabajo y seis archivos web nuevos. Se conservaron siete modificaciones y seis altas de UI en apps/web y las referencias v06 en origen. No se copió al laboratorio el BAT local ni configuraciones reales.

## Modificados

- apps/api/src/main.ts
- packages/database/prisma/schema.prisma
- CHANGELOG.md
- docs/PROJECT_STATUS.md
- docs/HANDOFF.md

## Añadidos

- apps/api/src/inbox.ts
- apps/api/src/inbox-queue.ts
- apps/api/src/inbox-runner.ts
- apps/api/test/inbox.test.ts
- apps/api/test/inbox-crash.mjs
- infrastructure/docker/compose.inbox.yaml
- scripts/f07-check.cjs
- packages/database/prisma/migrations/202612120002_fixture_inbox/migration.sql

Además se incluyen los trece informes F07 y el ZIP de intercambio. Se reutilizaron paquetes y Dockerfile existentes. No hubo cambios de dependencias ni de pantallas, colas históricas, automatizaciones comerciales o fixtures OAuth.

## Diagnóstico

GET /diagnostics/inbox en la API, solo con sesión activa y OWNER según F04. Devuelve unique, duplicates, counts por estado, recovered (filas con más de una reserva, no necesariamente exitosas), oldestPendingMs y process con rejected, measured, meanMs y maxMs del proceso. Los estados ausentes en counts equivalen a cero. El total de entregas válidas es unique más duplicates. Para ver recuperadas con éxito cruzar DONE con attempts mayor que uno. Revisar FAILED, antigüedad, reservas repetidas y tiempo de respuesta. No se exponen eventos, cuerpos, destinatarios ni secretos. Los contadores del proceso se reinician con la API.
