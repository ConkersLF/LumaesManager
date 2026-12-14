# Migración aditiva 13

packages/database/prisma/migrations/202612130003_local_send/migration.sql crea SendIntent, SendKey y SendAudit. Contiene claves externas, control de estados, intento máximo uno, recibo obligatorio para aceptación y confirmación, índices de pendientes e historial, privilegios acotados y disparador de auditoría. El disparador impide retroceder el número de intentos y restringe los cambios posteriores al armado. La aplicación no tiene permisos para eliminar intenciones, claves o eventos.

Se inicializó una única composición privada con una imagen de doce migraciones de F11.2. Se aplicó seed y se compararon cantidades y huellas de filas ordenadas de las 36 tablas anteriores en lumaes_test, excluido el historial interno de Prisma. Se aplicó sólo 202612130003_local_send. No hubo diferencias. Había datos en Business, IntegrationAccount, Listing, OrderLine, Product y SaleOrder. La conservación sólo se afirma para la muestra observada.

En lumaes_fresh, otra base del mismo PostgreSQL, se desplegaron desde cero las trece migraciones. En ambas bases se verificaron 13 migraciones terminadas y una restricción market_disabled validada. Las doce migraciones anteriores se mantuvieron intactas.

Para suspender, cortar primero el proceso privado y conservar las filas. Una reversión funcional debe mantener el historial y conciliar las reservas armadas. No eliminar tablas ni editar migraciones aplicadas. Un ajuste de esquema adicional requiere una migración posterior revisada.
