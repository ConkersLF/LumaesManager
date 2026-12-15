# F12.4 · migraciones

202612140005_work_events es la migración aditiva 18. WorkEvent referencia SalesOrder, PieceAssessment y User. El índice único por scope, venta y versión ordena el historial. La unicidad de scope y request protege contra repeticiones. Los CHECK limitan acciones, formato, versión, forma JSON y evaluación requerida. El rol lumaes_app recibe SELECT e INSERT. La lógica de transición corresponde al dominio.

Se aplicaron primero las 17 migraciones intactas en lumaes_test, seed y las 130 pruebas del flujo anterior. Se compararon recuentos y MD5 de filas ordenadas para las 47 tablas anteriores, incluidas 57 evaluaciones y excluido el registro Prisma. Ninguna diferencia tras migrar. En lumaes_fresh se desplegaron las 18 desde cero. En ambas bases se contaron 620 restricciones validadas y 107 índices válidos del esquema público, con market_disabled presente.

