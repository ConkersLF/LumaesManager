# Operación local del propietario

## Estado

No se creó una cuenta real. El panel actualizado requiere migración y aprovisionamiento local explícitos. No hay registro web, contraseña predeterminada ni enlace de recuperación. Los ejemplos siguientes son para una intervención posterior autorizada.

## Preparación

1. Comprobar ambiente, proyecto, identidad de los volúmenes, conexión y autorización para escribir. Confirmar que la imagen contiene F04, que las seis migraciones están aplicadas y que existe el negocio local creado por la semilla autorizada. El CLI no crea ese negocio.
2. Seleccionar el contenedor API exacto del proyecto elegido con una consola TTY privada. No usar terminal compartida o grabada. No ejecutar con entrada redirigida.
3. Para crear el primer propietario, dentro del contenedor en /workspace ejecutar:

~~~sh
node packages/database/dist/admin-cli.js create
~~~

También puede invocarse desde el host mediante docker exec -it seguido del nombre confirmado del contenedor API y del comando anterior. No usar -T, parámetros de contraseña, variables o tuberías.

4. Confirmar el destino escribiendo exactamente el ambiente y la base que solicita la herramienta. Para la prueba F03 el destino lógico es testing/lumaes_test. Si no coincide con lo esperado, cancelar. La entrada se mantiene oculta, incluida la confirmación de destino.
5. Introducir un usuario de 3 a 64 caracteres. Se eliminan espacios extremos y se convierte a minúsculas. Empieza por letra ASCII o número y admite punto, guion y guion bajo. Elegir una frase única, de al menos 15 caracteres efectivos y hasta 256 bytes, y repetirla. Utilizar un gestor de contraseñas privado.
6. Si ya existe un propietario se rechaza la creación. Iniciar sesión en /login desde la web local del ambiente y verificar la identidad con GET /api/auth/session. Cerrar desde la navegación y confirmar que las páginas protegidas dejan de estar disponibles.

## Recuperación

Con acceso autorizado al host y a la misma identidad de negocio, ejecutar en el contenedor comprobado:

~~~sh
node packages/database/dist/admin-cli.js recover
~~~

Se requiere el login del propietario existente, confirmar destino y establecer otra contraseña. El procedimiento reactiva al propietario y revoca sus sesiones mediante trigger. No se debe reactivar una cuenta deshabilitada por un incidente sin revisar antes el motivo. Si el login se desconoce, recuperar la identificación mediante el inventario administrativo autorizado, sin consultar ni imprimir hashes.

La prueba de F04 invocó la función de aprovisionamiento y recuperación con secretos efímeros de testing. No se utilizó una contraseña de operador ni se certificó manualmente el eco de una terminal real. La administración multiusuario y la revocación de sesiones desde una pantalla quedan fuera de esta versión.
