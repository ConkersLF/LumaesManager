# Pruebas efectivas

| Validación | Resultado |
|---|---|
| pnpm install --frozen-lockfile --strict-peer-dependencies | 422 paquetes en construcción deps sin caché |
| Imagen, Prisma y build | Correctos, Prisma Client 7.10.1 |
| Typecheck y lint | Correctos tras corregir el import de process del hijo y separar la excepción saneada del error original |
| Vitest en lumaf07z | 237/237, 19 archivos, 37,34 s |
| Base anterior | 202 aprobadas, incluidas 12 de integración web, 39 de OAuth y 34 de custodia |
| Nuevas | 35 aprobadas en inbox.test.ts, 4,354 s |
| WireMock | 79 PASS, sin diferencias con los 79 identificadores del catálogo |
| Autenticación y UI | Diagnóstico anónimo 401 y autenticado 200. Página /integracion/mercadolibre 200 con sesión, resumen con commercial falso. Inicio, callback y baja cubiertos por las suites F05 y F06 |
| Revisión de logs | Sin coincidencias de secretos de entorno, marcador privado, cookies ni patrones comprobados en Vitest y los servicios de aplicación revisados de lumaf07z y lumaf07e |

Se ejecutó una prueba preliminar de 35 casos y después la suite completa con el filtro por identidad del hijo de fallo. No se suman las repeticiones. Los 100 ciclos finales de R2 produjeron 300 entregas HTTP, 100 avisos únicos, 200 duplicados identificados, 100 obligaciones DONE y 100 efectos. Se forzó en cada ciclo una reserva obsoleta, dos despachadores, dos consumidores y otra reentrega. No variaron los conteos de cuentas ni pedidos. El conteo es independiente de las cargas y de los 100 ciclos históricos de renovación OAuth que también pasaron.

## Reproducción en entorno nuevo

1. Elegir otro proyecto, red, volúmenes e imágenes. Combinar compose.yaml con infrastructure/docker/compose.simulator.yaml, compose.testing.yaml, compose.oauth.yaml, compose.vault.yaml y compose.inbox.yaml en ese orden, todos los overlays en infrastructure/docker. Usar --profile simulation, --env-file externo de testing y un override de imagen exclusiva para todos los servicios de aplicación incluido inbox. Generar secretos efímeros F06 y F07_RANDOM independiente. Verificar config sin imprimir valores. Exigir red interna, cero puertos, postgres-testing, redis-testing y montajes del árbol aislado de solo lectura. No iniciar localhost.
2. Construir api. Levantar postgres, redis y wiremock. Ejecutar migrate y seed sintético. Iniciar api, web, worker y oauthfake. Mantener renew e inbox externos detenidos durante las pruebas con barreras.
3. En api ejecutar pnpm typecheck, pnpm lint, pnpm exec vitest run --no-file-parallelism y node /lab/lab.mjs test. Confirmar que se ejecuta inbox.test.ts y no se omite por falta de perfil.
4. Iniciar dos instancias inbox y verificar terminales. Para medir, dentro de api con F07_DISPOSABLE=yes ejecutar node scripts/f07-check.cjs load. El modo redis comprueba una recepción durable con Redis ya detenido y offline comprueba 503 con PostgreSQL ya detenido. El script no detiene recursos. Solo realizar esas maniobras sobre el proyecto explícitamente descartable y comprobar recuperación. No compartir el archivo privado de configuración.
5. Conservar evidencias saneadas y detener los recursos identificados. Los tres proyectos nuevos usados en F07 quedaron detenidos, sus volúmenes separados y sus archivos de ensayo fuera del repositorio.
