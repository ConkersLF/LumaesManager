# Contratos Marketplace para México · 12 de diciembre de 2026

La tabla describe solicitudes preparadas en memoria. En todas las consultas GET se exige HTTPS sobre api.mercadolibre.com, Authorization Bearer del servidor y Accept application/json. No hay escrituras comerciales. Los nombres internos no equivalen a scopes otorgados. Se requiere consentimiento del vendedor MLM y comprobar permisos efectivos en la aplicación de México antes de habilitar cada fila. Véanse [permisos funcionales, 04/03/2026](https://developers.mercadolibre.com.mx/es_mx/permisos-funcionales).

P significa limit de 1 a 10 y offset de 0 a 10000, límites locales conservadores. Se valida paging con total, limit y offset cuando está disponible. Las demás consultas son unitarias o listas asociadas sin paginación solicitada. No hay cuota universal verificada. Toda fila comparte la [política de errores HTTP](cliente-http.md), incluidos 403 por permisos y 404 por recurso ausente.

|Método y ruta|Parámetros y encabezados adicionales|Permiso interno y área por validar|JSON mínimo o proyección y efectos|
|---|---|---|---|
|GET /users/me|ninguno|identity, perfil autorizado|id y site_id MLM, solo lectura|
|GET /orders/{id}|ID decimal|orders, ventas|id, seller.id, status, order_items, pagos, cancelación, moneda, fechas, pack_id y shipping.id si existen, lectura|
|GET /orders/search|seller vinculado y P|orders, ventas|results de órdenes y paging, lectura|
|GET /items/{id}|MLM numérico, include_attributes=all|items, publicaciones y sincronización|id, seller_id, estado, atributos SELLER_SKU, lectura|
|GET /items/{id} para variantes|misma solicitud|items|variations con id, combinaciones y SKU propio, lectura|
|GET /shipments/{id}|x-format-new=true|shipments, ventas y envíos|id, remitente, estado, subestado, logística e historial, lectura|
|GET /shipments/{id}/orders|X-New-Domain=true|shipments y orders|lista order_id, pack_id e item_id, lecturas de comprobación hasta 50 referencias|
|GET /messages/packs/{pack}/sellers/{seller}|tag=post_sale, mark_as_read=false y P|messages, comunicaciones posventa|conversation_status.path y estado, paging, messages con participantes, fecha y dirección. Riesgo de marcado si se omite el parámetro|
|GET /messages/{id}|tag=post_sale|comunicaciones|pendiente, sin garantía suficiente de lectura sin marcado|
|GET /orders/{id} para pagos|mismo ID de orden|orders, ventas|payments con id, estado, importes, moneda, aprobación y relación, sin consulta a Mercado Pago|
|GET /missed_feeds|app_id, topic, P y site_id=MLM en items|feeds, aplicación y tópicos autorizados|messages con aplicación, usuario, topic, resource, identificador y fechas cuando existen, lectura|
|POST /oauth/token|formulario URL encoded con cliente y grant de código con redirect y PKCE o renovación|aplicación y consentimiento|par de credenciales, vigencia, usuario, tipo y scopes. Consume código o rota credenciales. Solo contrato controlado fuera del monitoreo|

## Fuentes oficiales y diferencias

- [Autorización](https://developers.mercadolibre.com.mx/es_ar/manejo-de-pagos/autenticacion-y-autorizacion) y [versión inglesa del 19/01/2026](https://developers.mercadolibre.com.mx/en_us/authentication-and-authorization). Los ejemplos regionales no validan el dominio de autorización mexicano. [Usuarios, 30/12/2025](https://developers.mercadolibre.com.mx/es_mx/usuarios-y-aplicaciones) sustenta la comprobación de identidad.
- [Órdenes y pagos, 21/08/2026](https://developers.mercadolibre.com.mx/es_ar/manejo-de-pagos/gestiona-ventas) y [búsqueda de ventas](https://developers.mercadolibre.com.mx/gestiona-ventas). Se toma el pago incluido en la orden del vendedor, sin extrapolar acceso a cobros independientes.
- [Variaciones, 30/12/2025](https://developers.mercadolibre.com.mx/es_mx/variaciones). SELLER_SKU tiene significado propio. No se sustituye con seller_custom_field.
- [Envíos, 18/09/2026](https://developers.mercadolibre.com.mx/envios) y [órdenes por envío](https://developers.mercadolibre.com.mx/es_ar/administra-proyectos-aplicaciones/envios). Los encabezados dependen de la ruta. Se contemplan sender.id y sender_id.
- [Posventa, 30/11/2026](https://developers.mercadolibre.com.mx/es_ar/manejo-de-pagos/mensajeria-post-venta) y [mensajes](https://developers.mercadolibre.com.mx/es_ar/mensajeria-post-venta). Se admite seller o sellers al validar la referencia devuelta. Se construye únicamente la ruta plural de paquete.
- [Notificaciones](https://developers.mercadolibre.com.mx/es_ar/administra-proyectos-aplicaciones/productos-recibe-notificaciones). Se distingue el historial limitado de la recepción regular. Sin fecha confirmada para esta página. Las referencias secundarias sin fecha indicada no tienen revisión independiente fechada en este informe.

Las páginas regionales del portal mexicano incluyen ejemplos de otros países. No demuestran disponibilidad, cuotas ni autorizaciones de una cuenta MLM.
