# F12.1 · cambios implementados

- apps/api/src/market/replies.ts implementa recepción privada, reserva, BullMQ, lectura, custodia, correlación y consulta.
- apps/api/src/market/sales.ts reutiliza la persistencia F09 y separa la reserva de mensajes.
- apps/api/src/market/connection.ts reutiliza lectura tipada de paquete para la proyección controlada.
- apps/api/src/market/catalog.ts registra replyPage con permiso de mensajes.
- apps/api/src/market/decision.ts y private-flow.ts aplican la barrera de revisión y la comprobación final.
- apps/api/test/private-flow.test.ts amplía el ensayo integrado con PostgreSQL, Redis y proveedor privado.
- packages/contracts/src/index.ts define tipos administrativos.
- packages/database/prisma/schema.prisma y migrations/202612140002_inbound_replies/migration.sql añaden modelos, restricciones y privilegios.
- CHANGELOG.md, docs/HANDOFF.md y docs/PROJECT_STATUS.md registran alcance y pendientes.

No se modificaron componentes visuales, BAT, dependencias, migraciones anteriores ni configuración operativa. Los informes del octavo checkpoint siguen en su directorio original.
