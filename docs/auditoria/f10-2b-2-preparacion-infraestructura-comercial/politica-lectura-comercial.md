# F10.2B.2 · Lista cerrada propuesta

Hoy ninguna llamada real. Futuro origen único https://api.mercadolibre.com con TLS, sin redirecciones, credencial solo en cabecera, segmentos tipados y parámetros construidos en servidor. Rechazar URLs, rutas codificadas, parámetros repetidos, IDs externos convertidos a Number y vendedores ajenos.

|GET futuro|Alcance y condición|
|---|---|
/users/me|Sin parámetros, solo cotejo de identidad durante alta aprobada
/orders/search|seller ligado, offset y limit acotados. [Ventas](https://developers.mercadolibre.com.mx/gestiona-ventas)
/orders/{id}|Decimal textual, verificar vendedor y ámbito. Lectura posterior
/items/{id}|MLM y dígitos. Bloqueado por falta de permiso acreditado. [Artículos](https://developers.mercadolibre.com.mx/es_mx/tipos-de-publicacion-y-actualizaciones-de-articulos)
/shipments/{id}|ID de orden propia previamente validada para derivar el envío. [Envíos](https://developers.mercadolibre.com.mx/envios)
/messages/packs/{pack}/sellers/{seller}|tag post_sale y mark_as_read=false obligatorio. Bloqueado hasta verificar semántica sin lectura implícita. [Mensajería](https://developers.mercadolibre.com.mx/es_ar/mensajeria-post-venta)
/missed_feeds|app_id propio, topic permitido y paginación acotada. [Recuperación](https://developers.mercadolibre.com.mx/productos-recibe-notificaciones)

El único POST de egreso contemplado es /oauth/token por concesión explícita. Sin PUT, PATCH, DELETE, POST comercial, conversaciones ni adjuntos. Ante 401 o 403 suspender esa operación y registrar la categoría. Los permisos efectivos y parámetros admisibles para la cuenta aún no se comprobaron.
