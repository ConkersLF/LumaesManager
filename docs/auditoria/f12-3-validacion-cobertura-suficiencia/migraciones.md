# F12.3 · migraciones

202612140004_piece_assessments añade PieceRequirement y PieceAssessment, índices únicos y un índice de historial. Se validan ámbito de testing, forma de datos y referencias. lumaes_app recibe SELECT e INSERT en ambos modelos. No se alteran las 16 migraciones anteriores.

En lumaaudit128 se aplicaron las 16 migraciones previas, seed y las 101 pruebas de flujo privado de F12.2. Se midieron 45 tablas de aplicación, entre ellas 131 filas BuyerReply y 117 PieceRevision. Tras aplicar la 17 coincidieron todos los recuentos y MD5 de filas ordenadas. Se excluyó el registro interno Prisma.

Una segunda base vacía lumaes_fresh recibió las 17 desde cero. En ambas bases se comprobaron 17 migraciones completas, 594 restricciones validadas del esquema público y 104 índices válidos. Se confirmó market_disabled en ambas.

