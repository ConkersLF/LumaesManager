# Operación y evidencia del simulador · Fase 3
Raíz definitiva: D:\Desarrollo\LumaesManager. El laboratorio reproduce intercambio HTTP interno con datos ficticios. Sus rutas /sim, sus códigos de estado comercial y sus garantías de historial son contratos provisionales del taller.

## Componentes
WireMock 3.13.2 con digest fijado, perfil simulation, DNS interno wiremock:8080 y verificación /__admin/health. El puente localhost publica 127.0.0.1:8085 en desarrollo. Testing usa lumaes-manager-test, credenciales, PostgreSQL y Redis propios, sin puertos publicados. El ejecutor efímero corre con Node 24 dentro de la API, registra mappings y usa el adaptador TypeScript. No hay un daemon adicional de generación.

El adaptador acepta un transporte inyectable, valida venta, política, aceptación e historial y limita origen, redirecciones y timeout. Errores de transporte se clasifican como inciertos; HTTP 429 y errores de servidor seleccionados son recuperables en lecturas. La escritura de prueba nunca se repite automáticamente. Los estados de WireMock diferencian aceptación antes de perder respuesta y desconexión anterior a aceptar. Para ambos el cliente obtiene error de transporte; solo el primero deja un mensaje de vendedor en el historial.

El receptor POST /lab/events solo se registra en la configuración del laboratorio. Verifica la llave local, el tipo de evento y las referencias sintéticas, persiste en IncomingEvent para la cuenta fixture/DEMO y encola un diagnóstico con ID del recibo. La repetición recupera el mismo recibo en PostgreSQL. Si falla la cola después de guardar el recibo, el productor puede repetir el evento. La retención limitada de BullMQ permite volver a crear una tarea técnica antigua; no hay efecto comercial.

## Operación
Desde la raíz, usar Node del host para invocar Docker; el ejecutor de escenarios usa Node 24 en el contenedor. Funciona con el mismo comando en Windows y Linux con Docker Compose. Requiere los ambientes inicializados de fase 2. El archivo .env y su equivalente de testing se conservan en privado. En esta ejecución se recuperaron las claves existentes desde los contenedores exclusivos del proyecto, sin mostrarlas ni regenerar contraseñas de los volúmenes.

| Acción | Comando |
|---|---|
| Arrancar laboratorio y verificar salud | `node scripts/simulator.mjs start` |
| Listar y ejecutar | `node scripts/simulator.mjs list` y `node scripts/simulator.mjs run B` |
| Combinar categorías | `node scripts/simulator.mjs run B10+chat-silence+event-duplicate+accepted-lost` |
| Reemitir el primer aviso de venta de una ejecución | `node scripts/simulator.mjs emit RUN` |
| Ver mensajes / solicitudes | `node scripts/simulator.mjs history RUN` / `node scripts/simulator.mjs requests` |
| Consultar servicios / parar solo WireMock | `node scripts/simulator.mjs status` / `node scripts/simulator.mjs stop` |
| Reiniciar mappings, journal y estados del laboratorio | `node scripts/simulator.mjs reset` |
| Arrancar testing y ejecutar todo | `node scripts/simulator.mjs --testing start` y `node scripts/simulator.mjs --testing test` |
| Regresión | `./scripts/manage.ps1 test -Environment testing` |

RUN es el identificador devuelto por run. reset afecta a todos los escenarios activos del WireMock del ambiente seleccionado. No borra recibos PostgreSQL, trabajos Redis ni ventas. Para repetir un solo escenario, volver a ejecutar run; cada ejecución recibe un namespace nuevo y el mismo estado inicial. El reloj lógico predeterminado es 2026-11-28T12:00:00Z; el proceso de laboratorio admite SIM_CLOCK y SIM_TIMEOUT_MS como variables. Por ejemplo, con servicios activos: `docker compose exec -T -e SIM_CLOCK=2027-01-01T10:00:00Z api node /lab/lab.mjs run ship-near`.

En Bruno abrir infrastructure/mock-mercadolibre/bruno, seleccionar Local, ejecutar Estado y asignar a run el ID impreso por la CLI. Consultar Venta, Permiso, Historial y Solicitudes. El journal administrativo local muestra el detalle HTTP y conserva hasta 2000 entradas; usar únicamente datos sintéticos. La colección fue creada para revisión manual. La automatización ejercitó los endpoints directamente.

## Ejemplo ejecutado y reproducibilidad
Se ejecutó dos veces `node scripts/simulator.mjs run B`. La primera repetición de verificación devolvió B-d54dc17e-1477-46ec-b130-8fba2835b22f. HTTP 201 confirmó el aviso y su registro con ID 7bf19648-db4e-4f3c-b82b-9f6d6ded0cd9; la cola devolvió ese mismo ID. El adaptador consultó una venta paid con dos lapiceros naturales SIM-1. La política ficticia permitió el contacto, WireMock registró un mensaje del vendedor y el historial devolvió la respuesta «Alba y Bruno, uno por lapicero, fuente Sol». La repetición conservó el contenido de la venta con otra correlación. Se ejecutó también el ejemplo combinado de diez unidades, aviso duplicado, silencio y confirmación perdida.

## Pruebas y alcance
74 casos del catálogo aprobados en testing; además se comprobaron destino prohibido, modo real y ambiente de producción. Un arranque de WireMock forzado con APP_ENV=production terminó en código 64. Next, API y worker compilaron. TypeScript estricto, ESLint y las 10 pruebas de regresión de F2 pasaron (Vitest 1.92 s). El adaptador .mts se verificó además con tsc explícito. El portal administrativo y la API real de Mercado Libre no se invocan durante estos ensayos.

Las respuestas del comprador y las transiciones son guiones. Las combinaciones admiten un caso por categoría; se conserva el mismo reloj y las características de las categorías elegidas. Los cambios de venta y fecha se modelan mediante lecturas sucesivas. Los adjuntos son recursos pequeños ficticios. La agrupación, elegibilidad, registro de recepción y tiempo de retención no certifican comportamiento del canal. El escenario masivo y las instrucciones A–J son datos para fases posteriores; no existe interpretación automática de grabado.

## Extensión y futura interfaz
Agregar una entrada con ID único a catalog.json, referenciar un SKU de products.json y, si introduce comportamiento, añadir su mapping y una aserción al ejecutor lab.mjs. Probar el caso solo, repetirlo y correr testing completo. Las decisiones internas de grabado están en personalizationBySku, fuera de los datos de publicación.

Para F4 se propone una vista de laboratorio con lista de escenarios y formulario de cantidad, variantes, pago, fecha lógica, restricciones, latencia, errores y respuestas. Debe ejecutar el mismo contrato de escenario que la CLI y mostrar una línea temporal por correlación con aviso, recibo, petición, respuesta y resultado incierto. Criterios: selección y repetición desde móvil y escritorio, permisos administrativos, indicador persistente de simulación, reinicio explícito con alcance visible y ausencia de ruta en producción. El dashboard podrá mostrar datos sintéticos con estados de carga/error y pruebas por teclado. Requiere autorización de F4 y diseño de la API de control antes de exponer operaciones al navegador.

## Catálogo ejecutado

Para cada ID, ejecutar node scripts/simulator.mjs run ID. Todos los registros usan el contrato provisional interno. Campos omitidos toman venta pagada de dos lapiceros, permiso disponible, reloj fijo, una notificación y respuesta sintética.

| ID | Caso | Categoría | Condiciones o fixture | Prueba |
|---|---|---|---|---|
| A | Lapicero individual | personalización | lines=[1,1] · messages="Grabar Alba, tipografía Sol." | Aprobada |
| B | Dos nombres | personalización | lines=[1,2] · messages="Alba y Bruno, uno por lapicero, fuente Sol." | Aprobada |
| B10 | Diez nombres | personalización | lines=[1,10] · messages="Alba, Bruno, Cira, Dani, Eva, Fede, Gala, Hugo, Iris, Juan. Misma fuente Sol." | Aprobada |
| C | Destapadores para evento | personalización | lines=[2,50] · messages="Mila y Teo, 10/06/2027, iconos de hojas; repetir el diseño en 50 piezas." | Aprobada |
| D | USB y caja | personalización | lines=[3,1] · messages="USB: Alba. Caja: Jardín, con hoja." | Aprobada |
| E | Producto estándar | personalización | lines=[4,3] · messages= | Aprobada |
| F | Pedido mixto | personalización | lines=[[1,2],[4,3],[1,1,"oscuro"]] · messages="Dos naturales Alba y Bruno; oscuro Cira." | Aprobada |
| G | Instrucciones incompletas | personalización | lines=[1,2] · messages="Solo tengo el primer nombre: Alba." | Aprobada |
| H | Corrección | personalización | lines=[8,1] · messages=["Grabar Alva.","Corrección: Alba."] | Aprobada |
| I | Selección de diseño | personalización | lines=[8,1] · messages="Elijo opción 2; combinar fuente de opción 1 con icono de opción 3." | Aprobada |
| J | Lote en varios mensajes | personalización | lines=[1,4] · messages=["Alba y Bruno en Sol","Cira y Dani en Luna"] | Aprobada |
| sale-pending | pending | venta | sale="pending" | Aprobada |
| sale-cancelled | cancelled | venta | sale="cancelled" | Aprobada |
| sale-pending-paid | pending-paid | venta | sale="pending-paid" | Aprobada |
| sale-paid-cancelled | paid-cancelled | venta | sale="paid-cancelled" | Aprobada |
| sale-missing | missing | venta | sale="missing" | Aprobada |
| sale-incomplete | incomplete | venta | sale="incomplete" | Aprobada |
| sale-pack | pack | venta | sale="pack" | Aprobada |
| sale-simultaneous | simultaneous | venta | sale="simultaneous" | Aprobada |
| chat-blocked | blocked | conversación | chat="blocked" | Aprobada |
| chat-window | window | conversación | chat="window" | Aprobada |
| chat-reason | reason | conversación | chat="reason" | Aprobada |
| chat-permission | permission | conversación | chat="permission" | Aprobada |
| chat-silence | silence | conversación | chat="silence" | Aprobada |
| chat-prior | prior | conversación | chat="prior" | Aprobada |
| chat-image | image | conversación | chat="image" | Aprobada |
| chat-attachment | attachment | conversación | chat="attachment" | Aprobada |
| chat-empty | empty | conversación | chat="empty" | Aprobada |
| chat-closed | closed | conversación | chat="closed" | Aprobada |
| accepted-lost | accepted-lost | resultado ambiguo | send="accepted-lost" | Aprobada |
| not-accepted | not-accepted | resultado ambiguo | send="not-accepted" | Aprobada |
| event-duplicate | duplicate | notificación | event="duplicate" | Aprobada |
| event-reordered | reordered | notificación | event="reordered" | Aprobada |
| event-delayed | delayed | notificación | event="delayed" | Aprobada |
| event-lost | lost | notificación | event="lost" | Aprobada |
| event-incomplete | incomplete | notificación | event="incomplete" | Aprobada |
| event-missing | missing | notificación | event="missing" | Aprobada |
| event-parallel | parallel | notificación | event="parallel" | Aprobada |
| event-replay | replay | notificación | event="replay" | Aprobada |
| event-message | message | notificación | event="message" | Aprobada |
| event-listing | listing | notificación | event="listing" | Aprobada |
| event-shipment | shipment | notificación | event="shipment" | Aprobada |
| ship-pending | pending | envío | shipping="pending" | Aprobada |
| ship-ready | ready | envío | shipping="ready" | Aprobada |
| ship-shipped | shipped | envío | shipping="shipped" | Aprobada |
| ship-cancelled | cancelled | envío | shipping="cancelled" | Aprobada |
| ship-near | near | envío | shipping="near" | Aprobada |
| ship-overdue | overdue | envío | shipping="overdue" | Aprobada |
| ship-changed | changed | envío | shipping="changed" | Aprobada |
| ship-unavailable | unavailable | envío | shipping="unavailable" | Aprobada |
| auth-valid | valid | autenticación | auth="valid" | Aprobada |
| auth-expired | expired | autenticación | auth="expired" | Aprobada |
| auth-refresh | refresh | autenticación | auth="refresh" | Aprobada |
| auth-invalid-refresh | invalid-refresh | autenticación | auth="invalid-refresh" | Aprobada |
| auth-invalid-credentials | invalid-credentials | autenticación | auth="invalid-credentials" | Aprobada |
| auth-forbidden | forbidden | autenticación | auth="forbidden" | Aprobada |
| auth-refresh-error | refresh-error | autenticación | auth="refresh-error" | Aprobada |
| auth-revoked | revoked | autenticación | auth="revoked" | Aprobada |
| fault-400 | 400 | fallo HTTP | fault="400" | Aprobada |
| fault-401 | 401 | fallo HTTP | fault="401" | Aprobada |
| fault-403 | 403 | fallo HTTP | fault="403" | Aprobada |
| fault-404 | 404 | fallo HTTP | fault="404" | Aprobada |
| fault-409 | 409 | fallo HTTP | fault="409" | Aprobada |
| fault-429 | 429 | fallo HTTP | fault="429" | Aprobada |
| fault-500 | 500 | fallo HTTP | fault="500" | Aprobada |
| fault-502 | 502 | fallo HTTP | fault="502" | Aprobada |
| fault-503 | 503 | fallo HTTP | fault="503" | Aprobada |
| fault-504 | 504 | fallo HTTP | fault="504" | Aprobada |
| fault-timeout | timeout | fallo HTTP | fault="timeout" | Aprobada |
| fault-disconnect | disconnect | fallo HTTP | fault="disconnect" | Aprobada |
| fault-invalid-json | invalid-json | fallo HTTP | fault="invalid-json" | Aprobada |
| fault-incomplete | incomplete | fallo HTTP | fault="incomplete" | Aprobada |
| fault-latency | latency | fallo HTTP | fault="latency" | Aprobada |
| fault-temporary | temporary | fallo HTTP | fault="temporary" | Aprobada |

## Inventario y cierre
Archivos nuevos y modificados con diferencias de contenido, relativos a la raíz. Git también señaló cambios de formato de copia de trabajo que ya estaban presentes al comenzar. El índice y el historial se conservaron. No se realizó ningún commit ni push.

```text
AGENTS.md
apps/api/src/main.ts
CHANGELOG.md
docs/ARCHITECTURE.md
docs/AUTOMATION.md
docs/decisions/ADR.md
docs/DEVELOPMENT.md
docs/diagrams/ARQUITECTURA.md
docs/HANDOFF.md
docs/INTEGRATION_MERCADOLIBRE.md
docs/PROJECT_STATUS.md
docs/ROADMAP.md
docs/SECURITY.md
docs/SIMULATION_SCENARIOS.md
docs/SIMULATOR.md
docs/TECH_STACK.md
docs/TESTING.md
infrastructure/docker/compose.simulator.yaml
infrastructure/docker/localhost.mjs
infrastructure/mock-mercadolibre/bruno/bruno.json
infrastructure/mock-mercadolibre/bruno/environments/Local.bru
infrastructure/mock-mercadolibre/bruno/Estado.bru
infrastructure/mock-mercadolibre/bruno/Historial.bru
infrastructure/mock-mercadolibre/bruno/Permiso.bru
infrastructure/mock-mercadolibre/bruno/Solicitudes.bru
infrastructure/mock-mercadolibre/bruno/Venta.bru
infrastructure/mock-mercadolibre/catalog.json
infrastructure/mock-mercadolibre/lab.mjs
infrastructure/mock-mercadolibre/mappings/info.json
infrastructure/mock-mercadolibre/products.json
package.json
packages/integrations/mercadolibre/simulated.mts
README.md
scripts/simulator.mjs
```
Los ocho contenedores ajenos conservaron ID, timestamp de arranque y contador de reinicios. Desarrollo quedó con siete servicios saludables. El ambiente de pruebas quedó detenido. La reemisión del ejemplo B devolvió el mismo recibo y el mismo ID de trabajo. git diff --check pasó.
