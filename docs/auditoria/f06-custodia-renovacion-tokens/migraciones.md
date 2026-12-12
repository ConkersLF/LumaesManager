# Séptima migración

Se añadió packages/database/prisma/migrations/202612120001_fixture_vault/migration.sql. Crea las tablas de conexión y auditoría, restricciones de identidad sintética, índices de revisión y permisos del rol de aplicación. No modifica filas comerciales ni convierte la cuenta histórica de simulación.

En lumaf06v se desplegaron siete migraciones desde una base vacía y se ejecutó seed. En lumaf06u se montaron únicamente las seis anteriores en modo lectura para la primera aplicación, se ejecutó seed y después se aplicó el conjunto completo sin ese montaje. El contador de migraciones finalizadas pasó de seis a siete. Se comprobó la misma huella de contenido del pedido sintético antes y después.

No se migró el entorno habitual. Antes de cualquier actualización autorizada, respaldar, verificar recuperación y conciliar intentos. No usar una restauración antigua para reanudar automáticamente refresh de uso único.
