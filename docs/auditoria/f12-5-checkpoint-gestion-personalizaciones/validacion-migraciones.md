# F12.5 · validacion migraciones

La fase upgrade montó subconjuntos de los SQL originales en modo solo lectura. Con 14 migraciones se sembró lumaes_test. Se desplegaron luego 15 a 17 y finalmente 18. Se midió recuento y MD5 de filas ordenadas por tabla sin exponerlas. No se comparó el registro interno de Prisma como dato comercial.

| Versión | Tablas de aplicación | Tablas con filas | Tablas previas idénticas |
| ---: | ---: | ---: | ---: |
| 14 | 39 | 6 | — |
| 17 | 47 | 6 | 39 |
| 18 | 48 | 6 | 47 |

La actualización se probó sobre el seed base. Las tablas exclusivas de F12 aún estaban vacías en ese salto. F12.4 documentó por separado la migración sobre datos de F12.3. lumaes_fresh recibió la cadena completa desde cero. La fase migrations volvió a ejecutar deploy y status sobre lumaes_test.

Ambas bases registraron 18 migraciones completas con SHA-256 idéntico a los archivos del clon. Se contaron 620 restricciones públicas validadas, incluidas 58 claves foráneas, 107 índices válidos y listos y una restricción market_disabled. En las nueve tablas F12 el rol lumaes_app tiene INSERT y SELECT como permisos de tabla. ReplySource permite además actualizar nueve columnas. Las pruebas intentan modificar y duplicar WorkEvent y violar límites de PieceRevision.

Los cambios F12 corresponden a 202612140002_inbound_replies, 202612140003_piece_revisions, 202612140004_piece_assessments y 202612140005_work_events. No se reescribió SQL ni se creó una migración 19.

