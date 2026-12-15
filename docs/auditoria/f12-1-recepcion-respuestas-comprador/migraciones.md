# F12.1 · migraciones

Se añadió 202612140002_inbound_replies tras las 14 migraciones intactas. BuyerReply requiere identidad estable única y ReplySource referencia SalesNotice y BuyerReply. ReplyAudit referencia fuente y usuario. Tres índices explícitos para contacto, ámbito e historial, además de índices de PK y unicidad. La aplicación dispone de lectura e inserción y de actualización de columnas acotadas de la fuente. Ninguna de las tres tablas concede DELETE o UPDATE global.

En lumaaudit126 se levantó primero F11.5.1 con 14 migraciones y seed normal. Tras detener servicios se reabrió la base privada y se tomaron cantidades y huellas MD5 de agregados ordenados row_to_json, sin _prisma_migrations. Tras deploy de la 15 las 39 tablas previas conservaron filas y huellas. La muestra contenía 19 productos, 12 reglas, 10 evaluaciones, 9 versiones de plantilla, 7 evidencias, 10 decisiones, 4 intenciones, 12 claves y 19 eventos de auditoría.

En lumaes_fresh se aplicaron las 15 desde cero. Ambos destinos presentaron 15 migraciones terminadas, 518 restricciones públicas validadas, 42 FK, 94 índices válidos y market_disabled vigente. No se ejecutó una migración en ningún entorno del propietario. Para suspender el flujo dejar de invocarlo y conservar sus obligaciones. No eliminar las tablas ni revertir la auditoría.
