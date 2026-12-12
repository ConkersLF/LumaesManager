# Persistencia de F04

Se conservan sin cambios foundation, lab_order, lab_order_access, lab_contact y lab_rule_creation. La sexta migración es packages/database/prisma/migrations/202612110001_admin_auth/migration.sql. Su definición Prisma está en packages/database/prisma/schema.prisma.

- Se reutilizan User, Business, Role y UserRole. User conserva UUID, login único, active, createdAt y updatedAt. Se agrega passwordHash nullable para admitir cuentas anteriores sin asignarles credenciales.
- AdminSession usa una huella única, FK al usuario con borrado en cascada, ámbito, marcas de tiempo e índices por usuario/revocación y vencimiento. El rol de aplicación obtiene lectura, inserción y actualización.
- Un trigger revoca sesiones al modificar estado, contraseña, negocio o login. Las tablas de pedidos, productos y reglas no cambiaron. No se incorpora usuario por defecto ni se modifica seed para crearlo.

## Verificación de compatibilidad

| Proyecto aislado | Estado inicial | Resultado |
|---|---|---|
| lumaf04c16 | Volumen nuevo con PostgreSQL, sin migraciones | Seis aplicaciones correctas y seed ficticio. Se consultaron seis migraciones finalizadas sin reversión |
| lumaf04u16 | Volumen independiente con las cinco migraciones históricas y seed | Antes había cinco migraciones y una venta. Prisma aplicó solo admin_auth. Después había seis migraciones, una venta y cero sesiones |

La segunda prueba montó en lectura una copia de las cinco migraciones y su lock, retiró ese montaje para el segundo deploy y verificó creación y recuperación sobre la base actualizada. Es una representación sintética del esquema previo. No se copiaron datos del propietario.

La base habitual sigue en su estado anterior. Antes de actualizarla hay que contar con respaldo verificado, autorización expresa y una ventana que permita alinear imagen de API, web y base. No se diseñó una reversión destructiva. No iniciar una versión anterior eliminando manualmente la tabla de sesiones.
