# F12.6 · cambios implementados

- apps/api/src/market/board.ts implementa filtros, agregación y paginación. board-proof.ts vincula evidencia con custodia. assessment.ts incorpora el testigo interno a nuevas evaluaciones.
- catalog.ts despacha personalizationBoard y permite medir la acumulación durante pruebas. work.ts comparte la proyección vigente e incorpora workReleases y releaseUnits.
- packages/contracts/src/index.ts amplía LocalCatalogCommand, PersonalizationRequest, PersonalizationResponses, PersonalizationResult, estados, cantidades, lectura histórica y mexicoMidnight.
- apps/api/test/private-flow.test.ts añade cinco pruebas y conserva las existentes.
- scripts/audit-f12.ps1 y scripts/frontend-testing.ps1 permiten una composición privada explícita. infrastructure/docker/compose.pieces.yaml monta custodia sintética en la API. scripts/frontend-data.cjs delega la muestra en scripts/f12-data.cjs. scripts/f12-bff.cjs cubre bandeja, perfiles, acceso histórico, límites e importación. Se reutilizó f12-visual.cjs.
- Documentación de auditoría, estado, transferencia y changelog. Sin modificación del BAT, menú habitual, React, esquema o reglas de contacto.
