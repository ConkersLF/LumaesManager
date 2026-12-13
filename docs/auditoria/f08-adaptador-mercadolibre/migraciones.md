# Migración 9

packages/database/prisma/migrations/202612120003_market_connections/migration.sql

Se crean MarketConnection y MarketAudit, el índice de revisión y los permisos del rol de aplicación. Las relaciones inversas de Business y User solo afectan la navegación de Prisma. La migración no altera las ocho anteriores ni copia o transforma datos de fixtures. Véase el [modelo](modelo-conexiones-comerciales.md).

Se ejecutó migrate deploy y seed en PostgreSQL nuevo y aislado. En otra instancia se desplegaron primero ocho migraciones y el seed anterior. Se compararon las huellas de 22 tablas preexistentes antes y después de desplegar la novena, excluyendo el registro técnico de migraciones y las dos tablas nuevas. Coincidieron las 22 y se conservó la orden sintética de control. El resultado se limita al conjunto ensayado.

No ejecutar en el entorno habitual. Para recuperación futura suspender consumidores, preservar las tablas y volver al código previo compatible tras revisión. Si se requiere revertir datos, restaurar una copia verificada en otra instancia. No se propone borrar tablas.
