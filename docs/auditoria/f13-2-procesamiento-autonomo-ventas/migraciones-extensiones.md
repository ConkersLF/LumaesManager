# F13.2 · migraciones extensiones

Se ejecutaron las 18 migraciones Prisma desde cero en lumaes_fresh y se reprodujeron los prefijos 14, 17 y 18 con seed en lumaes_test. La extensión original de F13.1 se aplicó a la base con F12, con igualdad de las 49 tablas previas. Antes de F13.2 se ejecutó la prueba completa del principal para poblar concesiones cerradas, auditoría y reservas.

El instalador desplegó ambas versiones en la base limpia y actualizó la poblada desde F13.1. Se repitió la instalación. Las 53 tablas anteriores incluidas las migraciones mantuvieron conteos y huellas de filas serializadas y ordenadas. Se añadieron SalesPermission, SalesReceipt y OperationalExtension. No se creó ninguna concesión abierta durante la actualización.

La prueba -Probe añadió una columna inesperada en la transacción de verificación y produjo rechazo. Una nueva lectura del catálogo sin la alteración pasó. Se corrigió la preparación inicial de la función temporal de comparación porque el rol de migración de la base poblada no tenía TEMP. Se respetaron sus privilegios originales. El SQL de negocio se ejecutó con rol migrador y se preservó market_disabled.

