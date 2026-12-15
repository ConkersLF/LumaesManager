# F12.4 · cambios implementados

apps/api/src/market/work.ts concentra validación, decisiones y reconstrucción de eventos. assessment.ts integra resoluciones y delega tras el recálculo. pieces.ts comparte el tipo transaccional. packages/contracts/src/index.ts incorpora WorkReason y WorkCommand. packages/database/prisma añade WorkEvent y la migración 18. apps/api/test/private-flow.test.ts añade los escenarios privados.

Se reutilizan las rutas y comprobaciones administrativas. Sin cambios en la interfaz, el BAT, la integración de mensajería o las 17 migraciones anteriores. Los cambios de F12.1 a F12.3 se mantienen sin checkpoint.

