# Configuración y reproducción

Usar el árbol con los cambios F05 y Docker Compose. Elegir un proyecto nuevo, comprobar ausencia de contenedores, volúmenes, imágenes y redes con ese nombre. Generar fuera del repositorio un archivo privado con APP_ENV=testing, ML_MODE=disabled y valores aleatorios independientes para POSTGRES_PASSWORD, MIGRATION_PASSWORD, APP_DB_PASSWORD, REDIS_PASSWORD, SIM_KEY y F05_RANDOM. Para este último usar 16 bytes aleatorios como 32 dígitos hexadecimales minúsculos. Evitar sustituciones del shell.

Combinar en orden compose.yaml, infrastructure/docker/compose.simulator.yaml, infrastructure/docker/compose.testing.yaml e infrastructure/docker/compose.oauth.yaml, con --profile simulation, -p propio y --env-file externo. Usar un último overlay externo para image con la misma etiqueta única para api, worker, web, migrate, localhost y oauthfake. Verificar config sin emitir valores. Exigir red privada interna, cero puertos publicados, destinos postgres-testing/lumaes_test y redis-testing y montajes del árbol de validación solo lectura. Nunca iniciar localhost.

1. build api y up -d --wait postgres redis wiremock.
2. run --rm migrate y run --rm --no-deps api pnpm --filter @lumaes/database seed.
3. up -d --no-build --wait api worker web oauthfake. Comprobar identidad, montajes y puertos mediante inspección selectiva.
4. En exec -T api ejecutar pnpm typecheck, pnpm lint, pnpm exec vitest run --no-file-parallelism y node /lab/lab.mjs test. Exigir que la suite F05 se ejecute completa. Sin overlay las pruebas de integración del proveedor no están habilitadas.
5. Usar una imagen externa con Chromium en /usr/bin/chromium y playwright-core 1.57.0, solo en la red privada. Montar scripts/f05-browser.cjs junto a node_modules en modo lectura. Inyectar APP_ENV=testing, ML_MODE=disabled y QA_LOGIN y QA_PASS efímeros correspondientes a una identidad ficticia activa con rol OWNER en la base aislada. Ejecutar node f05-browser.cjs. Respetar cuotas de F04 entre repeticiones.

## Destinos

Cliente fijo fixture-f05 y proveedor http://oauthfake:8080 con /authorization y /oauth/token. Callback http://web:3000/auth/mercadolibre/callback. F05_SECRET solo en API y proveedor con prefijo fixture-. Web recibe F05_ENABLED=fixture. No hay selección de URL por variables. Capacidades comerciales de lectura y escritura deshabilitadas. Solo testing con simulación puede iniciar y canjear.

Referencias futuras no operativas. https://auth.mercadolibre.com.mx/authorization queda por confirmar. https://api.mercadolibre.com/oauth/token figura en la guía oficial. https://api.lumaes.store/auth/mercadolibre/callback es una propuesta que exige registro exacto y verificación posterior.
