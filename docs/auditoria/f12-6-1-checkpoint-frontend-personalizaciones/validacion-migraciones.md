# F12.6.1 · validacion migraciones

En 135 se aplicaron las 18 migraciones desde cero en lumaes_fresh. En paralelo lógico, sobre lumaes_test se reprodujo el prefijo compatible de F11.5 con las primeras 14 y seed. Había 39 tablas de negocio y seis pobladas. Al pasar a 17 quedaron 47 y al pasar a 18 quedaron 48. Se conservaron respectivamente las 39 y 47 huellas previas de filas ordenadas y cantidades. El seed representa negocio básico, sin poblar cada evolución de F12. La prueba cifrada se hizo aparte sobre esquema 18.

Prisma generado en la construcción. En origen y recuperación se encontraron 18 migraciones terminadas y market_disabled presente. El catálogo completo registró 814 restricciones, 58 foráneas y 315 índices, sin restricciones sin validar ni índices inválidos. La suite privada comprobó permisos SQL y la API recuperada consultó con su rol de aplicación. Sin cambios de esquema, migraciones o lockfile.

