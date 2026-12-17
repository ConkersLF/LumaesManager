# F13.2 · inventario docker

Se preservó 138 con diez contenedores detenidos y volúmenes testpg, testredis, engraving y control. Se usó una composición nueva 139 para conservar esa evidencia y probar instalación limpia. No se reutilizaron 136 ni 137. Las 358 identidades de contenedor iniciales permanecían al cierre.

|Recurso global|Antes|Después|
|---|---:|---:|
Contenedores|358|368
En ejecución|27|27
Imágenes|113|116
Volúmenes|119|128
Caché de compilación GB|92,81|94,43

El bloque lumaaudit139 tiene redes private, backend y simulator en 10.247.139.0/26, .64/26 y .128/26. Imágenes de prueba, navegador y dependencias. Volúmenes control, engraving, fixture, identity, ipc, testpg, testredis, tls y trust conservados. El material privado de prueba permanece fuera del intercambio.

Se detuvieron agente, proveedor y mediador antes de cerrar la composición. Cero contenedores activos de 139. Quedaron detenidos API, worker, web, oauthfake, Redis, PostgreSQL, WireMock, race y dos ejecuciones proof, una anterior fallida y una posterior con salida cero. Se observó una interrupción entre jornadas. Las cifras globales son instantáneas. Sin puertos publicados por la auditoría ni limpieza de recursos del propietario.

