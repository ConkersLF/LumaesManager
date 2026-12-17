# F13.1 · inventario docker

|Recurso|Antes|Después|
|---|---:|---:|
|Contenedores|348|358|
|Activos|27|27|
|Volúmenes|115|119|
|Imágenes|110|113|
|Espacio de imágenes|55.57 GB|56.91 GB|
|Caché de construcción|90.46 GB|92.81 GB|
|Volúmenes locales|4.329 GB|4.423 GB|

Los proyectos de 135, 136 y 137 estaban detenidos con recursos y evidencias previas. No se reutilizó la instancia recuperada, sus claves ni respaldos. Se utilizó un único proyecto nuevo lumaaudit138 con redes privadas 10.247.138.0/26, .64/26 y .128/26. Sin publicar puertos. Se conservaron testpg, testredis, engraving y control. El volumen Linux control conserva los permisos exigidos por Interlock, pues los montajes Windows se presentaban con modo 0777. Solo el controlador de prueba dispuso de escritura.

Los diez contenedores adicionales terminaron detenidos, incluidas las tres ejecuciones del controlador. El cotejo de ID, nombre y estado de ejecución no produjo cambios en los 348 preexistentes. Quedaron intactos lumaes-manager, lumaui102, lumareg102, lumaf12local, bloque 134, Guacamole, guacd y cloudflared. Sin reparación del ingreso 3450, cambios de DNS, túnel ni consulta a los datos personales del entorno interactivo.

