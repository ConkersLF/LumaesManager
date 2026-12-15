# F12.2 · cambios implementados

En apps/api/src/market se incorporan custody.ts, piece-plan.ts y pieces.ts. network.ts amplía provision, replies.ts conserva la recepción anterior y permite Ring, catalog.ts despacha las siete operaciones. apps/api/src/admin-catalog.ts indica no-store. El BFF visual queda intacto.

packages/contracts/src/index.ts añade PieceFields, PiecePlan y PieceCommand. packages/database/prisma contiene los modelos y la migración 16. apps/api/test/private-flow.test.ts amplía los ensayos privados. Se preserva el trabajo previo sin commit de F12.1. Sin cambios en el lanzador BAT.

