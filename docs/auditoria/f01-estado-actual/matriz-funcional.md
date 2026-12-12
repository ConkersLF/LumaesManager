# Matriz funcional · F01

Las rutas parten de la raíz. La clasificación se refiere al alcance escrito en cada fila. «IMPLEMENTADA Y VALIDADA» exige evidencia de prueba coincidente con ese alcance, histórica cuando se indica. «NO IMPLEMENTADA» significa que no se encontró una ruta ejecutable en el árbol revisado. Los casos ficticios se clasifican por separado.

## Referencias de código

| Clave | Archivo y puntos de inspección |
|---|---|
| API | apps/api/src/main.ts — ApiModule, Diagnostics, SimulationInbox, start |
| LAB | apps/api/src/lab.ts — LabController y timeline |
| DET | apps/api/src/lab-order.ts — projectLabOrder |
| W | apps/worker/src/main.ts — Worker, pulse, stop |
| C | packages/contracts/src/index.ts, contracts.ts y demo-data.ts — LabJob, LabOrderDetail, catálogo y consultas |
| DB | packages/database/prisma/schema.prisma y migrations/*/migration.sql |
| CFG | packages/config/src/index.ts — readConfig, databaseUrl |
| SIM | packages/integrations/mercadolibre/simulated.mts — endpoint, adapter, ChannelError |
| AUTO | packages/integrations/mercadolibre/automation.mjs — processSale, instructions, listingRules, guideBytes |
| ESC | infrastructure/mock-mercadolibre/catalog.json y lab.mjs — exercise, emit, stub y transition |
| T | tests/integration/diagnostics.test.ts |
| F | packages/database/test/foundation.test.ts |

## Identidad y acceso al proveedor

| Función | Estado | Evidencia y límite |
|---|---|---|
| Aprobación y permisos reales | BLOQUEADA POR DEPENDENCIA EXTERNA | Revisión comunicada por el propietario. Sin constatación independiente de permisos efectivos |
| Authorization Code e inicio de consentimiento | NO IMPLEMENTADA | API no construye autorización ni crea sesión de vinculación |
| PKCE S256 | NO IMPLEMENTADA | API y SIM sin generación de verificador ni desafío |
| Validación de state | NO IMPLEMENTADA | Sin correlación, caducidad ni consumo único en API o DB |
| Callback registrado | NO IMPLEMENTADA | ApiModule solo registra diagnóstico y, condicionalmente, laboratorio |
| Canje de código e identificación del vendedor real | NO IMPLEMENTADA | SIM ofrece sale, eligibility, history y send. No hay cliente de tokens |
| Cifrado, custodia y expiración de tokens | NO IMPLEMENTADA | DB IntegrationAccount solo vincula negocio, canal y referencia con entidades locales. Sin material cifrado, versión o vencimiento |
| Renovación automática y exclusión concurrente | NO IMPLEMENTADA | W solo consume sale y probe. No hay renovación bajo demanda, bloqueo o escritura condicional de credenciales |
| Recuperación de 401 y revocación real | NO IMPLEMENTADA | SIM clasifica errores HTTP sin reautorizar. No existe desconexión de cuenta ni suspensión por revocación |
| Sesión, expiración, renovación, rechazo y revocación ficticios | DISPONIBLE SOLO EN SIMULACIÓN | ESC auth-valid, auth-expired, auth-refresh, auth-invalid-refresh, auth-invalid-credentials, auth-forbidden, auth-refresh-error y auth-revoked usan solicitudes directas a stubs |
| Credenciales por ambiente | PARCIALMENTE IMPLEMENTADA | .env y .env.testing locales ignorados, proyectos distintos en scripts/manage.ps1. CFG no admite perfiles ni credenciales OAuth reales |

## Recepción, cola y recuperación

| Función | Estado | Evidencia y límite |
|---|---|---|
| Webhook público y validación del origen, aplicación, vendedor y recurso | NO IMPLEMENTADA | API sin /webhooks/mercadolibre. La clave de laboratorio no autentica al proveedor |
| orders_v2 | NO IMPLEMENTADA | API solo transforma sale ficticio en trabajo de negocio |
| messages Created y Read | NO IMPLEMENTADA | message ficticio termina en probe. Sin discriminación, sincronización de hilo ni lectura |
| shipments | NO IMPLEMENTADA | shipment dispara probe. DET consume una instantánea |
| payments | NO IMPLEMENTADA | Ausente de la lista de temas en SimulationInbox y de LabJob |
| Receptor local y validación | DISPONIBLE SOLO EN SIMULACIÓN | API /lab/events comprueba clave, identificadores sim-, tema y corrida para venta automática. ESC event-incomplete, event-message, event-listing, event-shipment |
| Persistencia y unicidad de avisos con clave | IMPLEMENTADA Y VALIDADA | DB IncomingEvent único por cuenta y eventKey. F verifica duplicado y cambios distintos, aprobado según v05. La clave admite nulos |
| Reserva genérica por propósito | IMPLEMENTADA Y VALIDADA | F prueba IdempotencyRecord y DB impone unicidad compuesta. AUTO usa otra tabla |
| Duplicado de entrega ficticia | DISPONIBLE SOLO EN SIMULACIÓN | API createMany con skipDuplicates, compara tema y recurso y usa UUID persistido como jobId. ESC event-duplicate y event-replay |
| Eventos tardíos, perdidos y desordenados | PARCIALMENTE IMPLEMENTADA | ESC event-reordered comprueba llegada 2,1. event-delayed y event-lost modelan anomalías. Sin versión de recurso, barrido o reparación en W |
| Redis y BullMQ de diagnóstico | IMPLEMENTADA SIN VALIDACIÓN SUFICIENTE | C comparte lumaes-diagnostics. API encola, W consume, T comprueba estados e intentos con lectura intermitente |
| Reintento de trabajos | PARCIALMENTE IMPLEMENTADA | API probe de diagnóstico tiene tres intentos con espera fija de 500 ms. sale tiene tres con espera exponencial inicial de 200 ms. El probe de avisos no recibe ese presupuesto |
| Fallos terminales | PARCIALMENTE IMPLEMENTADA | W registra id por intento. API retiene 100 fallidos y 100 diagnósticos o 500 eventos completados según opciones. Sin circuito operativo de revisión y reejecución |
| Recuperación tras reinicio | PARCIALMENTE IMPLEMENTADA | compose.yaml conserva volúmenes y AOF. W cierra en SIGTERM/SIGINT. Sin reencolado desde IncomingEvent ni prueba de caída entre persistencia y publicación |
| Concurrencia | PARCIALMENTE IMPLEMENTADA | W procesa dos trabajos por instancia. LAB admite cuatro corridas por proceso. Sin serialización distribuida por cuenta, pack o conversación |

## Pedido y comunicación

| Función | Estado | Evidencia y límite |
|---|---|---|
| Consulta y proyección de ventas | DISPONIBLE SOLO EN SIMULACIÓN | SIM /sale, LAB allOrders, run y detail, DET y C. No hay importador hacia SaleOrder y OrderLine |
| Pago y cancelación | DISPONIBLE SOLO EN SIMULACIÓN | AUTO exige paid. pending y cancelled devuelven unpaid sin verificar pagos independientes. ESC sale-pending-paid y sale-paid-cancelled quedan fuera de automatic |
| Packs y simultaneidad comercial | DISPONIBLE SOLO EN SIMULACIÓN | ESC sale-pack y sale-simultaneous prueban recursos directamente. DET deja relatedPackOrders vacío |
| Identificación personalizada, publicación, SKU y variante | DISPONIBLE SOLO EN SIMULACIÓN | AUTO instructions consulta listing-guides.json y LabListingRule. Desconocido deriva a review, estándar se omite. ESC auto-mixto y sin-grabado |
| Alta de reglas y plantillas | DISPONIBLE SOLO EN SIMULACIÓN | apps/api/src/listing-rule.ts parseListingRule valida variantes, fuentes y marcadores names, units, pieces. LAB createRule rechaza duplicados. apps/web/lib/rule-validation.test.ts cubre la web |
| Guías adjuntas | DISPONIBLE SOLO EN SIMULACIÓN | API limita PNG a 512 KiB. LAB createGuide decodifica con sharp y usa SHA-256. AUTO incorpora base64. ESC guias-mixtas, guia-ausente y guia-rechazada. Sin carga remota |
| Motivos permitidos | DISPONIBLE SOLO EN SIMULACIÓN | SIM /eligibility devuelve allowed y reason. ESC chat-reason, chat-window y chat-permission. Sin catálogo ni elección real de motivo |
| Envío posventa y prevención de duplicados | DISPONIBLE SOLO EN SIMULACIÓN | AUTO revisa historial y reserva LabContactAttempt antes de /messages. ESC event-parallel y accepted-lost verifican conteo HTTP en journal |
| Respuesta de comprador y adjuntos recibidos | DISPONIBLE SOLO EN SIMULACIÓN | SIM /history y DET mapean mensajes. ESC chat-image, chat-attachment. Sin consumidor posterior de respuestas |
| Asignación por pieza | PARCIALMENTE IMPLEMENTADA | AUTO numera solicitudes. DET deja todas las unidades personalizadas pendientes y particulariza G. Sin vínculo persistido pieza–texto–fuente |
| Confirmaciones de instrucciones | NO IMPLEMENTADA | DB LabOrderProjection guarda detalle JSON. No hay acción ni registro de confirmación por unidad. accepted describe contacto |
| Fecha límite y alertas | DISPONIBLE SOLO EN SIMULACIÓN | DET compara con DEMO_REFERENCE_CLOCK y umbral de 120 minutos. ESC ship-changed, ship-overdue y ship-unavailable. Sin recálculo periódico real |
| Adaptador de ventas y comunicación real | NO IMPLEMENTADA | W importa AUTO que importa exclusivamente SIM. Sin cliente de pedidos, pagos, envíos ni mensajes del proveedor |

## Ambientes, operación y facturación

| Función | Estado | Evidencia y límite |
|---|---|---|
| Rechazo de modo real en CFG | IMPLEMENTADA Y VALIDADA | F comprueba rechazo de ambiente productivo e integración real según v05. ESC prueba además el destino de SIM |
| Aislamiento efectivo en ejecución | NO VERIFICADA | Compose declara red privada y destinos fijos. Sin inspección de redes activas, proxy ni resolución DNS |
| Monitoreo de solo lectura | NO IMPLEMENTADA | CFG no admite ese modo. No hay cliente de lectura ni política de operaciones |
| Producción con autorización explícita | NO IMPLEMENTADA | CFG rechaza producción. No existe habilitación por cuenta y acción |
| Autenticación y permisos administrativos | PARCIALMENTE IMPLEMENTADA | DB User, Role, Permission y tablas puente. Sin sesión ni guardas de usuario en API. apps/web/lib/bff-guards.ts valida ambiente y origen |
| Demo pública, API pública y manager autenticado | NO IMPLEMENTADA | Sin perfiles desplegables para esos destinos en Compose. docs/DEPLOYMENT.md describe topología prevista |
| Estado externo de los dominios y rem.lumaes.store | NO VERIFICADA | Sin consultas ni modificaciones de infraestructura |
| Periodos de facturación | NO IMPLEMENTADA | Sin ruta API, contrato C ni modelo DB |
| Documentos fiscales | NO IMPLEMENTADA | Sin cliente o repositorio fiscal en SIM, AUTO o DB |
| Descarga PDF y XML | NO IMPLEMENTADA | LAB solo sirve PNG de guías |
| Notas de crédito | NO IMPLEMENTADA | Sin entidad ni operación de ajuste en DB y API |
| Cargos y bonificaciones | NO IMPLEMENTADA | SaleOrder.total y OrderLine.unitPrice no constituyen un desglose fiscal |
| Sincronización periódica fiscal | NO IMPLEMENTADA | C y W no definen trabajos fiscales. pulse solo acredita actividad del worker |
| FacturasML | NO IMPLEMENTADA | Sin conector, contrato ni dependencia específica en apps o packages |

