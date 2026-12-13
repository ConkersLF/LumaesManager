# Reconstrucción desde el commit

Se clonó localmente con --no-hardlinks --no-checkout --no-tags. Se retiró origin solo del clon y se hizo checkout separado de 9f33e53db97386dead646a129fdaddcac2ae6320. Sin alternates, remotos ni archivos ignorados o locales al iniciar. fsck correcto. Se compararon los 343 archivos con los blobs admitiendo la conversión de finales de línea.

Para repetir usar dos nombres inéditos. En este ensayo se usaron lumaf081a y lumaf081b. Comprobar colisiones de contenedores, imágenes, redes y volúmenes. Generar fuera del clon valores aleatorios propios de cada proyecto, incluidas claves de 32 bytes para custodia y PKCE. APP_ENV=testing y ML_MODE=disabled.

Combinar compose.yaml con los overlays compose.simulator.yaml, compose.testing.yaml y compose.oauth.yaml bajo infrastructure/docker. En el principal añadir compose.vault.yaml y compose.inbox.yaml. Aplicar override externo con imagen exclusiva por proyecto y perfil simulation. Verificar config con tools, red privada interna, ningún puerto publicado, montajes del clon de solo lectura y volúmenes testpg y testredis del proyecto. No arrancar localhost.

1. Construir api con build --no-cache. Dockerfile instala con pnpm install --frozen-lockfile --strict-peer-dependencies, genera Prisma y compila. Las descargas de construcción requieren acceso a dependencias. La ejecución de pruebas se aísla después.
2. Iniciar postgres, redis y wiremock. Ejecutar migrate y seed de @lumaes/database. Iniciar api, worker, web y oauthfake. Mantener inbox y renew externos detenidos durante las pruebas de carreras. Verificar etiquetas, red y montajes de los siete contenedores.
3. Ejecutar pnpm typecheck, pnpm lint, pnpm exec vitest run --no-file-parallelism y node /lab/lab.mjs test en api. Ejecutar pruebas de páginas y BFF. Iniciar dos inbox solo para rendimiento y recuperación.
4. En el secundario usar otra etiqueta de la misma imagen inmutable recién construida. Montar solo las ocho migraciones previas del clon en modo lectura para el primer despliegue. Ejecutar seed, scripts/fingerprint.sql y huella de SaleOrder. Desplegar las nueve sin montaje y repetir. Coincidieron las 22 tablas anteriores excluyendo el registro Prisma y tablas nuevas, y la orden de control se conservó.
5. En el secundario sin custodia validar ausencia del componente y ejecutar scripts/f02-cycles.mjs con F02_DISPOSABLE=yes en contenedores de un solo uso. Conservar los controles de autenticación. Detener solo los proyectos comprobados.
