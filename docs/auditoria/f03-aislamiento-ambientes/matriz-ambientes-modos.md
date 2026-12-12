# Ambientes y capacidades · F03

## Política efectiva

ML_MODE conserva un solo valor operativo: disabled. Bloquea el acceso real en todos los casos. SIM_BASE_URL habilita exclusivamente la capacidad ficticia cuando el destino y el ambiente son válidos. No se introdujo un segundo significado para una credencial ni un modo real de prueba.

| APP_ENV | RESOURCE_ENV | ML_MODE | Perfil y destino | Resultado |
|---|---|---|---|---|
| development | development | disabled | Base, sin variables de laboratorio | Diagnósticos locales y almacenamiento de desarrollo. Rutas de laboratorio cerradas |
| development | development | disabled | simulation, WireMock interno | Pedidos ficticios, productos, reglas, guías, escenarios y reset controlado |
| testing | testing | disabled | Base con overlay testing | Diagnóstico y pruebas contra recursos de testing, sin laboratorio |
| testing | testing | disabled | simulation y testing | Laboratorio completo, suite de escenarios y recursos de prueba |
| production | production | disabled | Sin simulación | Política válida sin acceso remoto. El runtime local de API y worker rechaza recursos productivos. La web no habilita laboratorio |
| production | cualquiera | cualquiera | WireMock o configuración de laboratorio | Rechazo |
| cualquiera | distinto o ausente | cualquiera | Cualquiera | Rechazo por identidad de recurso |
| cualquiera | cualquiera | monitoring, automation, real, simulation u otro | Cualquiera | Modo técnico no disponible. No se selecciona adaptador |
| desconocido o ausente | cualquiera | cualquiera | Cualquiera | Rechazo |

Monitoreo queda reservado para lecturas y avisos futuros, sin escrituras comerciales. Automatización queda reservada para permisos explícitos por operación. Ninguna de las dos capacidades puede activarse en F03. No existe un cliente de Mercado Libre real. Los métodos de envío simulados solo generan tráfico interno de WireMock.

## Variables y valores seguros

| Entrada | Contrato |
|---|---|
| APP_ENV, ML_MODE | Requeridos. La ausencia no concede capacidades. Los scripts generan desarrollo o testing con integración deshabilitada |
| RESOURCE_ENV | Inyectado por Compose, development en base y testing en overlay. No añadir al archivo local del propietario |
| SIM_BASE_URL | Solo http://wiremock:8080, inyectado por la superposición de simulación en API, worker y web |
| SIM_KEY | Requerida por API, CLI y BFF para habilitar el laboratorio. Se genera localmente en el primer arranque del simulador cuando falta. El worker no necesita la clave del receptor |
| SIM_TIMEOUT_MS, SIM_CLOCK | Tiempo del adaptador entre 20 y 10000 ms, 500 por defecto. Reloj opcional de fixtures. Solo en simulación |
| LAB_LOCAL_PREVIEW | Opcional, true o false para vista local únicamente dentro del laboratorio permitido |
| LUMAES_API_BASE_URL | Ausente o exactamente http://api:3001. El servidor usa ese origen fijo y rechaza redirecciones |
| DATABASE_URL | Inyectada para el servicio que conecta a la base. Puerto 5432, rol específico de aplicación o migración, sin opciones adicionales |
| POSTGRES_PASSWORD, APP_DB_PASSWORD, MIGRATION_PASSWORD, REDIS_PASSWORD | Generación independiente por archivo local. No compartir archivos entre ambientes. El overlay distingue además la representación de las credenciales de testing |

Los lanzadores aceptan únicamente las claves declaradas para los archivos locales, sin duplicados, con valores alfanuméricos, guion o guion bajo. Se admiten comentarios completos y líneas vacías. No sustituir esas claves desde la sesión del proceso. Las variables internas de Compose no se escriben en los archivos locales. Los tiempos, el reloj y las opciones de vista previa no se propagan automáticamente desde esos archivos.

## Servicios, datos y registro

Desarrollo utiliza solo datos ficticios, puente loopback y diagnósticos técnicos. Testing usa datos efímeros y sin publicación. Ambos admiten reset de WireMock exclusivamente en simulación. La ejecución individual se retira del inspector local, sin borrar la base. En producción no hay rutas, herramientas ni política de almacenamiento productivo autorizadas por este proyecto. Registrar solo identificadores técnicos, estados y motivos genéricos. Los registros de WireMock son locales y no deben contener información real.
