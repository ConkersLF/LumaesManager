# Antigravity · UI v07

El contrato está disponible para diseño y pruebas privadas. Antes de integrarlo hay que registrar el BFF seguro y su transición de sesión, validar HTTPS y mantener separación por ambiente. Usar [diagnóstico](contrato-diagnostico.md) y [ventas](contrato-ventas.md) como fuente de campos y errores. No incorporar estos ejemplos al frontend.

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
