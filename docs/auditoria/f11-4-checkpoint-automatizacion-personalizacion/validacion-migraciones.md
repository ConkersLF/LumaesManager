# F11.4 · validacion migraciones

En lumaaudit123 se montaron como solo lectura las diez primeras carpetas del clon y migration_lock.toml sobre packages/database/prisma/migrations en migrate. Tras seed, se repitió con doce y se retiró el montaje para deploy y status de las trece. Las etapas agregaron 202612130001_catalog, 202612130002_decisions y 202612130003_local_send.

Se compararon por tabla count y MD5 del agregado ordenado de row_to_json, excluyendo _prisma_migrations. Coincidieron con el estado final las 30 tablas del paso 10 y las 36 del 12. La garantía se limita al contenido sembrado, incluidas tablas vacías. En lumaes_fresh se desplegó todo desde cero con Prisma en el mismo PostgreSQL, cambiando únicamente la base de destino.

Ambas bases mostraron 13 migraciones terminadas, 478 restricciones públicas validadas, 38 FK, market_disabled vigente, 84 índices válidos y ocho disparadores habilitados, incluidos audit_send y seis de decisión. lumaes_app carece de DELETE y UPDATE global sobre SendIntent, SendKey y SendAudit. Dispone de INSERT y SELECT y actualización de columnas concretas en SendIntent. El registro protege frente a borrado por la aplicación, sin pretender resistencia a un administrador privilegiado.
