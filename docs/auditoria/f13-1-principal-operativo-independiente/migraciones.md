# F13.1 · migraciones

Se eligió una extensión SQL explícita de testing. El arranque Windows y el arnés previo exigen 18 migraciones de Prisma. Una migración automática adicional impediría iniciar instalaciones existentes con el BAT intacto. El esquema opcional vive en packages/database/extensions/f131.sql y se accede con consultas parametrizadas, sin modificar el cliente generado ni simular una migración Prisma 19.

En 138 se reprodujeron los prefijos 14 → 17 → 18 con seed verificando las 39 y 47 tablas anteriores en cada salto. En lumaes_fresh se aplicaron desde cero las 18 migraciones. Se instaló la misma extensión en ambas bases con SET ROLE lumaes_migrate. El primer intento detectó una palabra reservada de SQL y revirtió toda la transacción. La versión corregida usa grant_id.

En lumaes_test ya había BuyerReply y PieceRevision cifrados. Se compararon antes y después nombres, conteos y MD5 de filas serializadas ordenadas de las 49 tablas anteriores. Cero diferencias. Se mantuvo el volumen de cifrado. En cada base se hallaron 54 restricciones nuevas, 8 foráneas, 7 índices, cero restricciones sin validar, cero índices inválidos y cero concesiones iniciales. Se verificó ausencia de UPDATE y DELETE sobre auditoría y de UPDATE sobre capability para lumaes_app. La extensión exige market_disabled validado y 18 migraciones finalizadas. No ejecutar dos veces sobre la misma base.

