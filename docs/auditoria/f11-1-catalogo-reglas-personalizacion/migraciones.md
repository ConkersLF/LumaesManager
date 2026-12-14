# Migración aditiva 11

Archivo packages/database/prisma/migrations/202612130001_catalog/migration.sql. La transacción crea CatalogProduct, CatalogRule y CatalogEvaluation. Incluye restricciones de ámbito, entorno y proveedor, claves de actor y conexión, referencia compuesta de regla a producto, control de clasificación y versión, y privilegios de lectura e inserción. Las relaciones de auditoría se comprueban en SQL. El cliente Prisma usa identificadores escalares. El servicio verifica el vínculo completo incluida la generación en cada solicitud.

En lumaaudit120 se instaló la imagen anterior con diez migraciones y seed sintético. Se calcularon recuentos y huellas ordenadas de filas de 30 tablas de negocio, excluyendo el registro interno de Prisma. Había datos previos en Business, IntegrationAccount, Listing, OrderLine, Product y SaleOrder. Se aplicó únicamente 202612130001_catalog. Las 30 comparaciones previas y posteriores coincidieron.

En otra base vacía lumaes_fresh del mismo servidor aislado se ejecutó prisma migrate deploy con las once migraciones. Ambas registraron 11 terminadas y una restricción market_disabled validada. No se modificó ninguna migración anterior.

Si se debe interrumpir, cerrar acceso a los nuevos contratos y volver a una aplicación compatible con el esquema ampliado. Conservar tablas e historial. No hacer rollback destructivo ni modificar el historial de Prisma. Corregir con una futura migración revisada.
