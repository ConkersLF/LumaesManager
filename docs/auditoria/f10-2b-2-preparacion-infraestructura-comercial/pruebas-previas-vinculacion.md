# F10.2B.2 · Pruebas antes de la vinculación

|Control|Evidencia y alcance|
|---|---|
Reconstrucción|Bloque 140 nuevo, instalación e imágenes, database, upgrade, migrations, services, seed y compile. Base b2_trial adicional con esquema aleatorio
Identidad y claves|Credenciales sintéticas de init y clave TLS efímera. vault.test.ts cubre clave ausente e incompatible. Sin instancia productiva
OAuth|oauth.test.ts con proveedor ficticio, vector RFC 7636, state ajeno, expiración forzada en Redis, repetición, verifier, redirect, denegación, 4xx, 5xx, pérdida y timeout
Ámbito|market.test.ts valida vendedor, permisos, sesión y bloqueo previo al transporte. Sin credenciales reales
Ingreso|HTTPS a loopback, 100 avisos de orden, una repetición, un pago y dos acciones de mensajes. Verificación posterior desde otra conexión a PostgreSQL. 103 obligaciones en hold
Fallos|Conexión cerrada del receptor dio 503. Detener Redis y luego PostgreSQL por separado produjo 200 → 503 → 200 en health/ready para cada dependencia
Rutas|Host y ruta fijos del ensayo, cuerpo excesivo, duplicación de campos, aplicación o vendedor ajenos y URL inválida. Pruebas BFF incluyeron 200, 400, 404, 403 y 401
Escrituras|Sin cliente comercial en la sonda. ML_MODE disabled, datos sintéticos y sin transmisiones reales. Falta probar el futuro despliegue con rutas externas

Para reproducir desde un laboratorio nuevo con bloque 140 libre, usar PowerShell 7 y scripts/audit-f12.ps1 por fase con -SubnetId 140 -Development. No reinicializar los volúmenes conservados. Tras seed crear b2_trial con propietario lumaes_migrate en el PostgreSQL desechable. Ejecutar scripts/b2-trial.cjs solo en la imagen de ensayo con su entorno privado, red backend y tmpfs efímero.

~~~powershell
docker run --rm --network lumaaudit140_backend --read-only --tmpfs /tmp:rw,noexec,nosuid --env-file .local/lumaaudit140/private.env -e APP_ENV=testing -e ML_MODE=disabled -e B2_TRIAL=lumaaudit140 -v "${PWD}/scripts/b2-trial.cjs:/b2-trial.cjs:ro" lumaaudit140:test node /b2-trial.cjs
~~~

La prueba necesita DDL para el esquema de ensayo. No conceder ese rol al receptor productivo. Terminar con compile, test, scenarios, bff y stop. Los cortes de dependencias solo corresponden a esta composición desechable.
