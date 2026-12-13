# Entrega para F10.2A y Antigravity · v07 a v10

## Frontera de integración

Las tres rutas GET descritas aquí responden en el Gateway HTTPS de ensayo. Ninguna está montada en el BFF habitual. Antigravity aún no puede llamarlas desde las pantallas existentes. Laboratorio conserva sus propios pedidos y simulaciones. No usar esos datos como sustituto silencioso de ventas. Contrato significa testing privado con datos sintéticos. Producción permanece bloqueada.

## Trabajo previo en F10.2A

1. Definir en el BFF el acceso de solo lectura por el origen administrativo permitido y la transición de sesión F04. Validar HTTPS, host y proxy confiable. Conservar la cookie host-only y mantener credenciales del proveedor fuera del navegador.
2. Resolver en servidor el propietario y negocio, la conexión vigente y su generación. Denegar sesiones revocadas y cruces de ámbito. No aceptar esos selectores desde el cliente.
3. Registrar los tres GET con validación estricta de ruta y parámetros. Compartir esquemas TypeScript y validación en ejecución para éxito, respuesta reducida y errores. Preservar decimales, identificadores, nulos y marcas de entorno. Excluir trazas y cabeceras privadas.
4. Exigir no-store, no-referrer, restricción de marcos y ausencia de caché compartida. Probar sesión caducada, cambio de generación, corte, ámbito ajeno, paginación y estados incompletos en testing. Entregar pruebas de contrato y rutas efectivas antes de conectar vistas.

|Versión|Lectura requerida|Dependencia o límite|
|---|---|---|
|v07 bandeja|GET /admin/sales|Lista paginada sin total global. Diferenciar vacío de error. No deducir líneas ni compradores|
|v08 detalle|GET /admin/sales/{external}|Resolver identificador textual. Mostrar líneas, importes y pagos disponibles. Distinguir revisión de ausencia|
|v09 monitoreo|GET /admin/integration|Separar conexión, corte, salud local, cursores y alertas. No ofrecer reset, renew, alta, despacho ni reintento|
|v10 Inicio|GET /admin/integration|Usar solo recuentos presentes del ámbito vigente. Sin facturación agregada, tendencias ni extrapolación de páginas|

No hay consumo autorizado de APIs comerciales, mensajes, escritura, marcado de lectura ni automatización. A continuación se reproducen los esquemas y ejemplos parciales de F10 para mantener compatibilidad documental. El ejemplo de lista vacía es {"source":"contract","commercial":false,"rows":[]}.

# GET /admin/integration

Disponible únicamente en Gateway privado de manager por HTTPS sin parámetros. Requiere cookie host-only de una sesión F04 de propietario activa en el negocio. Se valida la generación para acceder a estadísticas de ventas. La implementación no está montada en el BFF habitual.

200 devuelve commercial=false, environment=testing, automationAllowed=false, mode, stopped, capabilities, receiver, connection, services y alerts. connection puede ser null o incluir status, expiresAt, reviewAt y renewedAt, esta última nullable. Si no está CONNECTED se reduce la respuesta y capabilities queda vacío. Diferenciar DISCONNECTED, REFRESHING, UNCERTAIN, REAUTHORIZE y REVOKED. No inferir autorización por éxito HTTP.

Con conexión válida, groups contiene status, error nullable y _count. Sumar _count para filas únicas y duplicates para reentregas. Separar PENDING, LEASED, DONE, FAILED, STALE y REVIEW. orders, incomplete, review y logisticsReview son recuentos. oldestMs es null sin espera. cursors incluye mode, topic, updated, complete, gap y error. services se indexa por tarea con ok, at y next en milisegundos Unix. alerts se indexa por categoría con severity, at y count. receiver describe permiso del canal privado, no disponibilidad pública.

401 sin sesión válida, 403 host o transporte no permitido, 404 ruta desconocida, 405 método y 503 dependencia o ámbito no disponible. No devolver ni conservar trazas. Ver [ejemplos](#antigravity--ui-v07).


# Lecturas de ventas

GET /admin/sales admite limit entero de 1 a 50, predeterminado 20, y offset entero de 0 a 10000, predeterminado 0. Orden descendente por observación y luego UUID ascendente. GET /admin/sales/{external} usa identificador numérico textual de 1 a 30 cifras sin paginación por parte del cliente. Ambos requieren sesión activa de propietario y contexto de conexión vigente. La consulta selecciona exclusivamente SalesOrder del ámbito autorizado.

200 devuelve source=contract, commercial=false y rows. external es texto. status conserva el estado del proveedor. pack, shipment, currency y total pueden ser null. Importes se transportan como cadenas. payments conserva ID, orden, estado raw y known, importe, pagado, moneda y aprobación disponibles. cancellation es objeto vacío o grupo y código. quality, reconcile, reasons, synced y automationAllowed completan la fila.

Detalle devuelve una fila con lines activas. Campos item, variation y sku opcionales cuando no se conocen estos dos últimos, quantity y price decimales textuales, classification y quality. No suministra nombre de comprador, mensajes, direcciones, conteo global de paginación ni acciones. Un detalle ausente devuelve 404. Parámetros numéricos inválidos dan 400. Aplican las restricciones y errores del [diagnóstico](#get-adminintegration).


# Antigravity · UI v07

El contrato está disponible para diseño y pruebas privadas. Antes de integrarlo hay que registrar el BFF seguro y su transición de sesión, validar HTTPS y mantener separación por ambiente. Usar [diagnóstico](#get-adminintegration) y [ventas](#lecturas-de-ventas) como fuente de campos y errores. No incorporar estos ejemplos al frontend.

## Inicio e integración

GET /admin/integration. Ejemplo parcial de una instancia conectada de ensayo.

~~~json
{"environment":"testing","commercial":false,"mode":"monitoring","automationAllowed":false,"stopped":false,"capabilities":["orders","sync"],"receiver":"disabled","connection":{"status":"CONNECTED","expiresAt":"2026-12-12T18:00:00Z","reviewAt":"2026-12-12T17:58:00Z","renewedAt":null},"groups":[{"status":"PENDING","error":null,"_count":2}],"orders":1,"duplicates":0,"incomplete":0,"review":1,"oldestMs":3000,"services":{"sync":{"ok":true,"at":1797000000000,"next":1797000180000}},"cursors":[{"mode":"initial","topic":"orders_v2","updated":"2026-12-12T17:00:00Z","complete":true,"gap":false,"error":null}],"alerts":{}}
~~~

Mostrar siempre «Contrato de prueba». Priorizar corte, autorización incierta, fallos, huecos y antigüedad. Separar estado de conexión de salud del proceso. No representar valores ausentes como cero. Presentar fecha local desde ISO o epoch según campo. Sin control de reactivación.

## Pedidos y detalle

GET /admin/sales?offset=0&limit=20. GET /admin/sales/9007199254740993123. La lista omite lines. Ejemplo de detalle sintético.

~~~json
{"source":"contract","commercial":false,"rows":[{"external":"9007199254740993123","status":"paid","pack":null,"shipment":null,"currency":"MXN","total":"99.98","payments":[{"id":"2","order":"9007199254740993123","status":{"raw":"approved","known":true},"amount":"99.98","paid":null,"currency":null,"approved":null}],"cancellation":{},"quality":"valid","reconcile":true,"reasons":["rule"],"synced":"2026-12-12T17:00:00Z","automationAllowed":false,"lines":[{"item":"MLM101","variation":null,"sku":null,"quantity":"2","price":"49.99","classification":"unknown","quality":"review"}]}]}
~~~

Conservar IDs y decimales como texto. Paginar sin asumir total. Clasificación standard, engraving, unknown o ambiguous. Mostrar motivos de revisión, cancelación y estado de cada pago por separado. Ante 400 corregir parámetros, 401 renovar sesión administrativa, 403 denegar, 404 indicar ausencia, 405 no repetir método y 503 indicar indisponibilidad. No mezclar Laboratorio, no deducir capacidad de mensajería, no mostrar controles de escritura ni inventar datos personales.

