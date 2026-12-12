# Plan de aprobación, reconstrucción y restauración

## 1. Aprobar el alcance

El propietario decide sobre la lista de archivos, el tratamiento de evidencias históricas y el ajuste de .gitignore. No hay commit ni etiqueta creados. Reconfirmar HEAD y comparar huellas contra el manifiesto. Revisar cualquier cambio posterior a esta entrega, incluida una futura edición de reglas.

Tras autorización, preparar únicamente rutas M y N aprobadas mediante lista literal y revisar por separado las reglas. Verificar el diff preparado, la lista completa del índice, la ausencia de eliminaciones y el análisis de secretos. Ninguna incorporación masiva. La autorización de preparar el índice no supone permiso para crear un commit, etiqueta o publicar.

**Mensaje propuesto para el commit:** `chore: consolidar Lumaes Manager v01–v05 y estabilización BullMQ F02`

**Etiqueta anotada propuesta:** `checkpoint-f02-estable`, solo tras validar el commit y obtener autorización específica. Comprobar que sigue libre. No cambiar la versión de paquetes. Conservar el SHA completo del commit aprobado y asociar los resultados a ese SHA.

## 2. Probar el contenido exacto

Después de autorizar y crear el commit local, obtener un clon local desechable sin hardlinks, sin acceso remoto y con HEAD separado en ese SHA. Verificar estado limpio, 190 rutas si la selección no cambia, los cinco migration.sql, los paquetes y montajes. Git puede normalizar finales de línea. Comparar el árbol Git y revisar cualquier diferencia de bytes frente al manifiesto. No copiar .local, dependencias, dist ni configuraciones reales del original.

Usar un proyecto Compose exclusivo nuevo, etiqueta propia para todas las imágenes de aplicación, volúmenes vacíos, red privada interna y credenciales efímeras independientes. Mantener el archivo de entorno temporal y el override fuera del checkout. Fijar APP_ENV a testing y ML_MODE a disabled. El override debe cambiar la imagen de api, worker, web, localhost y migrate, sin alterar el Dockerfile ni los archivos del checkout. No utilizar el actualizador habitual.

Prefijo orientativo, con variables locales definidas previamente y rutas absolutas para los archivos externos:

~~~sh
docker compose -p "$PROYECTO_UNICO" --env-file "$ENTORNO_TEMPORAL" -f compose.yaml -f infrastructure/docker/compose.simulator.yaml -f "$OVERRIDE_IMAGEN" -f infrastructure/docker/compose.testing.yaml --profile simulation
~~~

Comprobar configuración efectiva en memoria sin volcar variables. Cancelar si el proyecto, la etiqueta, red o volúmenes ya existen, si se publica algún puerto, si se comparte un recurso con el entorno habitual o si hay montajes fuera del clon salvo configuración temporal prevista. No arrancar el puente localhost. Verificar que /adapter y /lab son montajes de solo lectura y que WireMock solo es accesible internamente.

## 3. Secuencia de aceptación posterior

Aplicar el prefijo de Compose a cada línea siguiente. Estas instrucciones no se ejecutaron en F02.1.

~~~sh
build --no-cache api
up -d --wait postgres redis wiremock
run --rm migrate
up -d --wait api worker web
exec -T api pnpm --filter @lumaes/database seed
exec -T api pnpm typecheck
exec -T api pnpm lint
exec -T api pnpm test
exec -T api node /lab/lab.mjs test
~~~

1. Verificar en el build Node 24 y pnpm 10.34.9 conforme al Dockerfile, instalación con --frozen-lockfile y --strict-peer-dependencies, generación Prisma y pnpm build de paquetes y aplicaciones. Si se requiere entorno totalmente desconectado, preparar antes una fuente local de imágenes y dependencias. Detenerse si faltan recursos. No habilitar tráfico hacia Mercado Libre.
2. Confirmar que PostgreSQL parte vacío y aplica exactamente foundation, lab_order, lab_order_access, lab_contact y lab_rule_creation en orden. Validar seed ficticio. Sin cambios de esquema o regeneración de migraciones.
3. Exigir typecheck y lint exitosos, 53/53 casos en 11 archivos, incluidas barrera y eliminación de trabajos. Confirmar 79 identificadores PASS únicos y equivalentes a catalog.json. El número de entradas del catálogo por sí solo no acredita ejecución.
4. Comprobar respuesta HTTP de inicio, pedidos, productos y laboratorio desde la red privada. Para repetir toda la carga F02, ejecutar scripts/f02-cycles.mjs según el inventario F02 en contenedores temporales, con 100 ciclos fríos, 100 calientes y 100 concurrentes. Verificar 1,200 trabajos y resultados terminales.
5. Conservar únicamente evidencias saneadas, versiones, SHA, conteos, incidencias y procedencia de recursos. Revalidar limpieza del clon. Retirar posteriormente solo los recursos desechables identificados. No tocar el proyecto habitual.

## 4. Puerta de cierre R7

Exigir reconstrucción sin archivos del directorio original, sin secretos reales y con todas las comprobaciones obligatorias aprobadas. Si falla, registrar la diferencia y mantener R7 abierto. Para restaurar código usar el SHA comprobado en un clon independiente. La etiqueta no respalda datos ni credenciales. No hay publicación ni inicio de F03 implícitos.
