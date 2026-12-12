# Reconstrucción desde 9557e09b597b6fd5483e67db65754cfa0433718f

## Procedencia

Clon local con git clone --no-hardlinks --no-checkout --no-tags, eliminación de origin solo en el clon y checkout separado por SHA. Sin alternates, sin archivos ignorados ni dependencias copiadas. git fsck --full terminó correctamente. El objeto de la etiqueta F02 aparece sin referencia en el clon por --no-tags. En origen conserva su referencia. Se compararon los 221 archivos del clon con sus blobs. En 143 solo varió el final de línea. El árbol de trabajo original tenía 52 diferencias de este tipo frente al índice. SQL en Git con LF.

## Preparación reproducible

Elegir dos nombres nuevos y comprobar ausencia de recursos homónimos. En esta ejecución se usaron lumaf041x y lumaf041y. Para cada uno preparar fuera del clon un archivo de entorno con APP_ENV=testing, ML_MODE=disabled y valores aleatorios independientes para POSTGRES_PASSWORD, MIGRATION_PASSWORD, APP_DB_PASSWORD, REDIS_PASSWORD y SIM_KEY. Evitar variables del proceso que los reemplacen. Definir un último overlay externo que solo fije image a <proyecto>:test para api, worker, web, localhost y migrate.

Usar docker compose con --env-file externo, -p propio, -f compose.yaml, -f infrastructure/docker/compose.simulator.yaml, -f infrastructure/docker/compose.testing.yaml y -f del overlay de imagen, en ese orden, con --profile simulation. Validar config en memoria incluyendo tools. Exigir red private interna, sin puertos, montajes del clon de solo lectura, volúmenes testpg y testredis del proyecto y destino postgres-testing/lumaes_test. No iniciar localhost. Verificar antes de escribir. En el principal se inspeccionaron además los seis contenedores, sus etiquetas, red, puertos y montajes antes del seed.

## Secuencia principal

~~~text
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

El Dockerfile ejecutó pnpm install --frozen-lockfile --strict-peer-dependencies, generación Prisma y build. La imagen de aplicación se construyó desde el clon. El motor y capas base inmutables pueden ser compartidos. El navegador externo usó Chromium y playwright-core 1.57.0 en una imagen de prueba separada, sin incorporar utilidades a la aplicación.

## Segundo destino

Etiquetar la misma imagen validada para el segundo proyecto. Arrancar solo su PostgreSQL. Copiar del clon el directorio de migraciones salvo 202612110001_admin_auth a una carpeta auxiliar. Montarla en modo lectura en /workspace/packages/database/prisma/migrations solo para run --no-deps --rm migrate. Ejecutar seed mediante run --no-deps --rm api pnpm --filter @lumaes/database seed. Contar migraciones finalizadas y comparar huellas de las filas SaleOrder ordenadas por id antes y después de run --no-deps --rm migrate sin montaje adicional. Comprobar creación y contraseña del primer administrador mediante provision y matches con datos efímeros.

## Confiabilidad

Con el API autenticador activo, ejecutar en contenedores separados run --no-deps --rm -e F02_DISPOSABLE=yes api node scripts/f02-cycles.mjs seguido de warm 100, parallel 100 y cuatro ejecuciones cold 25. Escalonar inicios cinco segundos. Conservar los límites administrativos. Revisar cada índice de cada serie y cada código de salida. Retirar únicamente recursos desechables cuya pertenencia se haya confirmado.
