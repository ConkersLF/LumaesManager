# Recuperación acotada

[Notificaciones oficiales](https://developers.mercadolibre.com.mx/es_ar/administra-proyectos-aplicaciones/productos-recibe-notificaciones) describe hasta dos días de historial. missed prepara una página de la aplicación vinculada y un tópico entre orders_v2, shipments, payments, messages e items. Para items incluye sitio. Comprueba aplicación, vendedor, tópico y sitio informado. De resource extrae únicamente un identificador según patrón. No sigue enlaces. Ausencia de paging, evento o fecha de envío activa possibleGap. Campos de identidad faltantes o incompatibles bloquean la página. Aplican [errores y cuotas](cliente-http.md).

## Persistencia propuesta

Una fila de cursor por negocio, conexión, generación, aplicación, ambiente, sitio y tópico guardará ventana, última fecha e ID confirmados, offset, revisión y estado de hueco. Registrar inicio, fin, intervalo, páginas, duplicados y errores por ejecución. Releer la última página con solapamiento y ordenar por fecha e ID cuando estén disponibles. El offset móvil no constituye evidencia de continuidad.

En una transacción insertar eventos deduplicados y obligaciones, después avanzar el cursor bajo control de versión. Confirmar únicamente tras commit. Un reinicio retoma la última frontera confirmada. Aislar eventos sin ID con huella canónica y marcar conciliación necesaria, sin deduplicar por recurso solamente. Si falta una página, vence la ventana o no hay progreso, registrar hueco y conciliar órdenes paginadas por vendedor con solapamiento temporal y lecturas de detalle. Eso no reconstruye todos los mensajes históricos. No existe programación productiva.
