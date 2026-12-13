# Laboratorio y propuesta de despliegue

Se usaron lumaf10a, lumaf10b y lumaf10c, sin reutilizar proyectos previos. Docker agotó los rangos automáticos. Tras comprobar ausencia de redes Docker y rutas del host en el rango elegido, se asignaron tres subredes internas separadas 10.247.106.0/24 a 10.247.108.0/24. No se borraron redes ni se publicaron puertos. Para repetir comprobar nuevamente disponibilidad local y elegir identificadores nuevos.

## Reproducción

1. Preparar copia con F09 y F10 incluidas. Generar secretos efímeros externos y valores APP_ENV=testing y ML_MODE=disabled. Combinar compose.yaml con overlays simulator, testing, oauth, vault e inbox de infrastructure/docker, perfil simulation e imagen propia por proyecto. Verificar config con tools, sin puertos, redes internas, bases de testing, volúmenes exclusivos y montajes de entrada de solo lectura.
2. Construir target deps sin caché y application con infrastructure/docker/Dockerfile. Arrancar postgres, redis y wiremock. Ejecutar migrate y seed. Levantar api, web, worker y oauthfake sin renew ni inbox independientes durante las carreras. Ejecutar pnpm typecheck, pnpm lint, pnpm exec vitest run --no-file-parallelism y node /lab/lab.mjs test en api.
3. Dockerfile.monitor exige argumentos APP y DEPS apuntando a las dos imágenes locales. Docker advierte por no definir valores predeterminados. Se evitan bases implícitas. Ejecutar como tarea de un uso en el contexto de api con esa imagen, sin publicar puertos, con node scripts/monitor.cjs. Usa Chromium y playwright-core de prueba. El runner se ensayó por capas equivalentes y se verificó después la construcción del Dockerfile consolidado.
4. El modo --outages se ejecuta aparte sobre infraestructura recién aislada. Esperar por cada marca ready redis-down, redis-up, pg-down y pg-up. Detener o recuperar con health check el servicio correspondiente del proyecto antes de crear el marcador del mismo nombre en /tmp del runner. No usar recursos habituales. Confirmar salida cero. Restaurar solo en un tercer proyecto sin procesos y seguir [cuarentena](respaldo-recuperacion.md).

## Operación futura

API 3001, web 3000, PostgreSQL 5432, Redis 6379 y dobles HTTP internos. El runner usa 8443 en loopback y 9443 mTLS. No son puertos de producción. El proxy futuro deberá aislar manager, api y demo. No exponer bases, WireMock ni workers. Mantener secretos fuera de imágenes, límites de memoria y CPU por función medidos en preproducción, logs rotados sin cuerpos, readiness por dependencia y supervisor externo con reintento acotado.

Separar el ciclo de mantenimiento de credenciales y procesamiento de la atención HTTP por permisos y capacidad. En F10 las tareas se componen en un proceso bajo control explícito. No se alteró Compose habitual ni se instaló un supervisor productivo. Para actualizar detener concesiones, drenar, respaldar, probar imagen, reiniciar paulatinamente y observar salud. Ante fallo cortar y volver al artefacto validado con F09 conservada, nunca reactivar un respaldo antiguo sin cuarentena.
