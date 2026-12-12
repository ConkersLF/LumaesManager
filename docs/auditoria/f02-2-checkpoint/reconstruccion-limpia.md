# Reconstrucción limpia e independiente

## Origen verificado

Se creó un clon local con git clone --no-hardlinks --no-checkout --no-tags. Se retiró el remoto origin solo del clon y se hizo checkout separado del SHA 2a1863d261360fdf609d1916e07ce0cdf5bab7a9. Git fsck --full terminó sin errores. Sin alternates ni cambios de trabajo, con 190 archivos en el índice. No se copiaron configuraciones reales, dependencias, compilados, bases ni material local ignorado. Los cinco SQL de migración conservan LF.

## Aislamiento observado

- Motor Docker 29.9.2 y Compose 5.6.1. Se confirmó que no existían contenedores, etiqueta de aplicación, redes ni volúmenes previos del proyecto lumaf022ea83. La aplicación se construyó con etiqueta lumaf022ea83:test. Las imágenes base de Node, PostgreSQL, Redis y WireMock se referencian por digest. El motor local y sus capas inmutables pueden ser comunes. Los recursos operativos y los datos se separaron.
- Se combinaron compose.yaml, infrastructure/docker/compose.simulator.yaml, un override de imagen fuera del clon para api, worker, web, localhost y migrate, y finalmente infrastructure/docker/compose.testing.yaml. Perfil simulation. Compose recibió un archivo vacío externo y valores efímeros aleatorios por entorno de proceso, con APP_ENV=testing y ML_MODE=disabled. No se guardaron secretos en los informes.
- Red lumaf022ea83_private interna. Volúmenes nuevos lumaf022ea83_pgdata y lumaf022ea83_redisdata. Se validaron configuración efectiva, identidad del proyecto, montajes de solo lectura procedentes del clon y ausencia de enlaces de puertos en ejecución. No se levantó el puente localhost. El API se consultó desde dentro de la red.
- Los seis servicios api, web, worker, postgres, redis y wiremock se observaron saludables en esa red. Los montajes procedían exclusivamente del clon para el SQL de inicio, adaptador, laboratorio y mappings. No hubo dependencias del árbol original en los contenedores.

## Secuencia ejecutada

Cada línea se ejecutó con el prefijo Compose del proyecto temporal descrito arriba. Para repetir se debe reservar un nuevo identificador libre, nuevos volúmenes, una etiqueta independiente y credenciales desechables. Ver el procedimiento del plan F02.1. No apuntar las pruebas a servicios habituales.

~~~sh
build --no-cache api
up -d --wait postgres redis wiremock
run --rm migrate
up -d --wait api worker web
exec -T api pnpm --filter @lumaes/database seed
exec -T api node -v
exec -T api pnpm -v
exec -T api pnpm typecheck
exec -T api pnpm lint
exec -T api pnpm test
exec -T api node /lab/lab.mjs test
~~~

A continuación se consultaron las cuatro vistas con fetch desde api y se ejecutaron los ciclos en contenedores independientes del mismo proyecto. El guion ya estaba en la imagen compilada desde Git. No se montó código de prueba externo.

~~~sh
run --no-deps --rm -e F02_DISPOSABLE=yes api node scripts/f02-cycles.mjs cold 25
run --no-deps --rm -e F02_DISPOSABLE=yes api node scripts/f02-cycles.mjs warm 100
run --no-deps --rm -e F02_DISPOSABLE=yes api node scripts/f02-cycles.mjs parallel 100
~~~

La primera línea se ejecutó cuatro veces. Las seis instancias se lanzaron en paralelo, con colas separadas. Los procesos de pruebas usaron las credenciales efímeras del propio proyecto desechable.

La comparación de los 190 archivos entre origen y clon detectó 113 con diferencias exclusivamente de fin de línea al materializar el checkout en Windows. La comparación normalizada resultó idéntica. El clon permaneció limpio incluso al listar archivos ignorados. No confundir este control con los 18 cambios de final de línea entre origen e índice antes del commit.
