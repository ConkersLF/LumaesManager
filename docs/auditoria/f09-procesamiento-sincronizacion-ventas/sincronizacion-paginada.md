# Búsqueda por vendedor

Sales.page ejecuta una página por invocación. initial recorre la ventana solicitada, incremental retrocede cinco minutos al principio y reconcile relee una ventana explícita para redescubrir ventas y revalidar las existentes. Se usa seller de la conexión, order.date_created.from y .to en UTC, sort=date_asc, limit=10 y offset. La página siguiente solapa una posición. Se conserva el tope local 10000 de F08. Véase [Órdenes de Marketplace](https://developers.mercadolibre.com.mx/es_ar/envio/gestiona-ventas), consultado el 12 de diciembre de 2026.

Cada resultado válido genera una obligación de lectura de detalle. La búsqueda no impone pagos ni cancelaciones. Se comprueban metadatos de página, tamaño esperado, total estable, firma de identificadores y calidad. Se admite AbortSignal. Los GET conservan reintentos seguros, Retry-After y presupuesto de F08. Sin programación automática.

La fecha de creación no identifica todas las modificaciones de ventas anteriores. Repetir ventanas históricas de conciliación además de la incremental. Si cambia el conjunto sin cambiar el total puede haber desplazamientos indetectables. Reducir las ventanas antes del límite local y repetir la conciliación. No se garantiza una instantánea del proveedor.
