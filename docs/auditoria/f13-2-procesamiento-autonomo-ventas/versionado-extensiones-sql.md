# F13.2 · versionado extensiones sql

Se eligió un registro explícito para preservar el arranque Windows, que comprueba exactamente 18 migraciones Prisma. f131.sql permanece intacta. f132.sql depende de la estructura completa de F13.1. OperationalExtension registra las versiones 131 y 132, sus SHA-256 de texto normalizado a LF sin blancos extremos y la fecha de instalación. El instalador fija las dos huellas esperadas antes de ejecutar SQL.

scripts/f132-extensions.ps1 ejecuta en una transacción con bloqueo de instalación. Construye una referencia temporal desde ambos scripts bajo el rol lumaes_migrate. PostgreSQL prepara la función temporal de comparación y el esquema de referencia con el propietario adecuado. ROLLBACK TO descarta la estructura de referencia antes de desplegar. Se comparan columnas, tipos, nulabilidad, identidad, valores predeterminados, privilegios, propiedad, restricciones e índices. El resumen MD5 del catálogo es un comparador local de estructura, sin pretensión de ser una firma de autenticidad.

Una instalación vacía requiere las 18 migraciones y market_disabled. Una instalación previa sin registro se acepta solo si su estructura coincide con F13.1. Si hay registro, se exigen exactamente dos versiones, huellas correctas y estructura final. Una estructura parcial o incompatible aborta. El rol de aplicación solo puede leer el registro.

Al restaurar, recuperar PostgreSQL y los volúmenes de identidad y configuración compatibles, cerrar el gate, verificar registro y huellas en una copia independiente y revisar vigencia antes de admitir trabajo. No se ensayó una nueva restauración integral en esta fase. Antes de adoptar migraciones formales habrá que unificar el chequeo del lanzador y establecer una línea base para instalaciones antiguas. No aplicar los SQL sueltos sobre una base instalada.

