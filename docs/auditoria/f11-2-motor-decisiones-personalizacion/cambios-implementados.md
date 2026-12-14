# Cambios implementados

Se conserva el sexto checkpoint fe19971ea1e2049d212124277deab56936b335d9 y el trabajo local de F10.2A.2 y F11.1.

| Archivo | Cambio de F11.2 |
|---|---|
| packages/database/prisma/schema.prisma | Tres modelos adicionales |
| packages/database/prisma/migrations/202612130002_decisions/migration.sql | Restricciones, permisos, índices y disparadores |
| apps/api/src/market/catalog.ts | Derivación de las cinco operaciones dentro de la autorización y transacción existentes |
| apps/api/src/market/decision-engine.ts | Pago exacto, metadatos de conversación, contacto y texto |
| apps/api/src/market/decision.ts | Vigencia, evaluación explícita e historial de borradores |
| apps/api/test/decision.test.ts | Escenarios, regresiones, casos negativos y concurrencia |
| CHANGELOG.md, docs/PROJECT_STATUS.md y docs/HANDOFF.md | Continuidad de fase |

Se reutilizaron BFF, Fastify y la configuración de F11.1. Sin cambios de interfaz, lanzador, worker, adaptador de escritura, DNS o datos del entorno habitual. Los auxiliares de ejecución de Docker y de comprobación HTTP se prepararon en el espacio de trabajo y no forman parte del producto. Sin commit, etiqueta ni preparación de índice.
