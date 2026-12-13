# Migración 10

packages/database/prisma/migrations/202612120004_sales/migration.sql

Añade SalesNotice, SalesOrder, SalesLine, SalesShipment, SalesEffect y SalesCursor. La relación inversa en MarketConnection es de Prisma. Las nueve migraciones anteriores se conservaron. Restricciones de identificación, unicidad, clase de contrato y bloqueo de automatización. SalesEffect solo admite inserción y consulta para la aplicación.

Se desplegaron diez desde cero y se ejecutó seed. En otra base se aplicaron nueve, seed y la décima. scripts/fingerprint.sql comparó recuentos y huellas de filas ordenadas en 24 tablas previas, excluidas las tablas nuevas y el registro técnico. Coincidieron todas. Se verificó además la orden sintética de control.

No se ejecutó en la base habitual. Antes de una eventual instalación, aprobar copia y ensayo de restauración, revisar permisos y suspender procesos. No revertir eliminando datos.
