# F10.2B.2B.1 · Resultados de pruebas

|Comprobación|Resultado|
|---|---|
PowerShell 5.1 real|Reproducción previa con salida 1, nueva acción con salida 0
Sonda Linux en tmpfs|13 controles PASS, salida 0
Instalación sintética posix147|Ausente y parcial bloqueadas. Completa verificada repetidamente, incluso con espacios en ruta
Instalación real|Dos ejecuciones correctas de VerifyProvision. Archivos idénticos durante la segunda
Regresión lumaaudit146|Build e instalación congelada, generación Prisma, compilación, typecheck y lint correctos
Vitest completo|771/771 en 42 archivos, 146,07 s. Incluye 11 casos de commercial-environment.test.ts
Escenarios históricos|79/79 PASS
BFF|200, 400, 404, 403, 401 OK
Matriz visual|60 controles y 52 solicitudes sin fallos

Los 13 controles nuevos son adicionales a Vitest. Cubren repetición, rechazo de regeneración, modo, UID, GID, faltante, inesperado, enlace, vacío, conservación de identidad y claves, cliente diferido, credencial SQL divergente y marcador incompatible. Se ejecutaron con Node sin red ni montajes comerciales. En la raíz del proyecto, para repetir únicamente esa sonda con la imagen local instalada, usar PowerShell.

~~~powershell
$src = Join-Path $PWD.Path 'infrastructure/commercial'
docker run --rm --pull=never --network none --read-only --user 0:0 --tmpfs /tmp:rw,nosuid --tmpfs /keys:rw,nosuid --tmpfs /prior:rw,nosuid -e SYNTHETIC_POSIX=1 -e ML_MODE=PREPARACION --mount "type=bind,src=$src,dst=/verify,readonly" --entrypoint node lumaescommercial:2a /verify/verify-provision.test.cjs
~~~

El primer auxiliar de comparación heredó la etiqueta Compose de la imagen y VerifyProvision rechazó correctamente la concurrencia. Se repitió con imagen Node independiente, salida 0 e igualdad confirmada. No se relajó el requisito de un único servicio comercial activo. Los 14 escenarios de navegador OAuth corresponden a la validación anterior. No se modificaron sus dependencias. Los dos proyectos de ensayo quedaron detenidos con sus volúmenes conservados.
