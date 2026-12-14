# F11.5 · migraciones

Se preservaron las trece migraciones y se agregó packages/database/prisma/migrations/202612140001_admin_templates/migration.sql. La migración 14 añade series UUID, reason y action opcionales a DecisionTemplate para trazabilidad sin modificar filas antiguas. action admite create, revise, activate y deactivate. Índices template_series, intent_timeline y evaluation_orders (GIN). Se mantienen privilegios de inserción y lectura sin edición destructiva, disparadores de invalidación y tablas SendKey y SendAudit.

Prisma Client generado correctamente. En PostgreSQL de testing vacío se verificaron catorce migraciones finalizadas, los tres índices y market_disabled validado. No se ejecutó una segunda actualización sobre copia poblada de trece migraciones ni se tocó la base habitual. Antes de actualizar un perfil con datos importantes mantener respaldo privado. No revertir eliminando historial.
