# F12.2 · migraciones

202612140003_piece_revisions es la migración 16. Añade PieceRevision, PieceSource y PieceAudit en una transacción. Se preservan las 15 anteriores y market_disabled. No se actualizan sobres ni se rellena contenido ficticio.

Se aplicó sobre lumaes_test con seed y ejecución previa de las 80 pruebas privadas de F12.1, incluidas 125 filas BuyerReply al medir la base. La comparación de recuentos y MD5 de filas ordenadas mostró cero diferencias en 42 tablas anteriores, excluido el registro Prisma. lumaes_fresh se creó sin tablas para desplegar la cadena completa. Ambas bases registraron 16 migraciones, 564 restricciones públicas validadas incluidas las internas del servidor y 99 índices válidos. En ambos casos se encontró market_disabled.

