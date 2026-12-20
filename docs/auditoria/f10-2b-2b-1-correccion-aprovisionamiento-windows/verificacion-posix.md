# F10.2B.2B.1 · Validación POSIX

El inventario compara nombres exactos por directorio y rechaza archivos inesperados, faltantes, enlaces, directorios en lugar de archivos, enlaces físicos múltiples, tamaño cero y contenido vacío. Se abre sin seguir enlaces y se valida el descriptor. No se invoca chmod ni chown en la instalación. Las modificaciones negativas de modo y dueño se restringen a tmpfs sintético.

|Destino|UID y GID|Modo exacto|
|---|---|---|
web, api, receiver, proxy, admin|1000 y 1000|0400
pg/pass y redis/users|0 y 0|0444
tunnel/proxy.crt|65532 y 65532|0400

Los dos archivos de arranque conservan el modo previsto por provision.cjs dentro de volúmenes separados. El control no amplía permisos. Se verificaron cuatro pares certificado y clave, identidad DNS interna, firma, vigencia, claves públicas distintas y copias de confianza. El certificado del proxy en el volumen del futuro túnel coincide. No hay credencial de túnel en ese volumen.

La lectura de los archivos de aplicación se repitió con el lector del proyecto bajo UID y GID 1000. El alcance cubre la instalación inicial, no instalaciones ya rotadas o ya activadas.
