# Estado efectivo de Docker

Antes de crear recursos se observaron 36 proyectos Compose. 210 contenedores en total, 25 activos y 185 detenidos. Redes Docker con rangos 172.16/12 y 192.168/16 subdivididos, y bloques /24 de 10.247 con terceros octetos 106–108 y 111–117. Se contrastaron las rutas IPv4 del host y no hubo cruce con 10.247.118.0/24. Espacio disponible de 280757710848 bytes en C y 959624286208 en D.

|Clase|Total|Activos|Tamaño|Recuperable estimado|
|---|---:|---:|---:|---:|
|Imágenes|55|31|32.95 GB|7.711 GB|
|Contenedores|210|25|181.3 MB|4.612 MB|
|Volúmenes|68|62|2.177 GB|0|
|Caché de construcción|430|0|65.55 GB|21.44 GB|

Puertos publicados preexistentes en loopback 3000, 3001, 3447, 5434, 6380 y 8085. También se observaron publicaciones ajenas en 5433, 8091, 9990, 9991 y 9992. Ninguna se cambió. lumaui102 conservaba siete servicios en ejecución y entrada local, lumareg102 siete detenidos, lumaes-manager seis activos y uno detenido, Guacamole cuatro activos. Se preservaron los proyectos personales, sus redes y rem.lumaes.store.

## Limpieza solicitada anteriormente

Estado verificable de auditoría y propuesta solamente. No se encontró docs/auditoria/mantenimiento-docker ni acta de ejecución. Persisten recursos de lumaf041x, lumaf05z, lumaf061s, lumaf07d, lumaf081a, lumaf09a–d, lumaf10a–c y lumaf101a–d, entre otros. Algunos proyectos de pruebas antiguos aún tienen procesos activos. No es posible excluir actuaciones parciales no documentadas. No hubo limpieza durante esta revisión.

## Recursos de F10.2A.1

Una sola composición lumack102a1, red interna lumack102a1_private 10.247.118.0/24 sin puertos y volúmenes lumack102a1_testpg y lumack102a1_testredis. Siete servicios de aplicación e infraestructura. Imágenes lumack102a1:test, lumack102a1-deps:test y lumack102a1-browser:test. Los procesos de una ejecución son efímeros. El clon y su configuración de testing son privados. No enviar datos de esos volúmenes.

Para futuras tareas ordinarias reutilizar los dos proyectos reservados si están disponibles. Para retirar el ensayo independiente, confirmar propietario, dependencias y conservación de evidencia por ID, revisar si hay capas compartidas, presentar lista y solicitar autorización separada. Nunca inferir permiso de borrado desde el espacio recuperable.
