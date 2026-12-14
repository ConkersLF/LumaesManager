# Inventario F11.3

| Archivo | Cambio |
|---|---|
| apps/api/src/market/sales.ts | Exportar la misma revisión canónica de F09 y permitir reservar una notificación específica |
| apps/api/src/market/catalog.ts | Dos consultas administrativas bajo las guardas originales |
| apps/api/src/market/send-evidence.ts | Verificación de fuente controlada, composición, ventas y mensajes |
| apps/api/src/market/private-channel.ts | Envío y lectura de recibos exclusivamente por HTTPS privado |
| apps/api/src/market/private-flow.ts | Composición, autorización, intención, despacho, Worker, recuperación y conciliación |
| apps/api/src/market/send-report.ts | Resumen y trazabilidad sin datos privados |
| apps/api/test/send-provider.ts | Servidor HTTPS de prueba con resultados controlados |
| apps/api/test/private-flow.test.ts | Escenarios de integración, concurrencia y terminación de proceso |
| packages/database/prisma/schema.prisma | Tres modelos nuevos |
| packages/database/prisma/migrations/202612130003_local_send/migration.sql | Tablas, restricciones y auditoría |
| infrastructure/oauth/provider.mjs | Cierre explícito de servidor sintético al recibir señales |
| CHANGELOG.md, docs/PROJECT_STATUS.md y docs/HANDOFF.md | Continuidad de la fase |

Se mantuvieron los cambios locales de las fases anteriores. No se alteró la lógica del clasificador ni se copió el motor de decisiones. El consumidor de prueba no se registra en el proceso ordinario. Las sondas adicionales de indisponibilidad física y BFF se ejecutaron desde el espacio de auditoría. No forman parte de la suite normal. Los archivos ZIP contienen documentación saneada.
