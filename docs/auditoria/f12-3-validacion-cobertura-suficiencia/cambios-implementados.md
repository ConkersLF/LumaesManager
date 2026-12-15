# F12.3 · cambios implementados

apps/api/src/market/assessment.ts integra autorización heredada, datos actuales, requisitos e historial. sufficiency.ts calcula cantidades y motivos. catalog.ts y pieces.ts conectan las operaciones al bloqueo y la comprobación de procedencia de F12.2. packages/contracts/src/index.ts define AssessmentCommand. packages/database/prisma incluye ambos modelos y la migración 17.

apps/api/test/private-flow.test.ts amplía las pruebas de integración y medición. Se preservaron las aserciones anteriores y los cambios locales de F12.1 y F12.2. Sin cambios visuales, de Worker, BAT o infraestructura habitual.

