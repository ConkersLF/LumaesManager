# Conciliación y recuperación

La búsqueda por creación se complementa con revisión de siete días por hora y missed_feeds para orders_v2 cada 15 minutos. Se solicitan páginas limitadas y se reanuda una ventana no terminada. Los cambios de total, desplazamientos detectados y páginas incompletas pasan por las protecciones F09. Revisar intervalos más antiguos manualmente con permisos y presupuesto. Una ausencia nunca elimina ni cancela una venta.

El [historial oficial](https://developers.mercadolibre.com.mx/es_mx/productos-recibe-notificaciones) se limita a dos días. Un hueco o una interrupción prolongada requieren revisar el cursor y conciliar ventanas de órdenes. Las lecturas de estado actual no recuperan necesariamente mensajes ni transiciones intermedias. No se programaron tópicos adicionales.

Las reservas vencidas se recuperan por el despachador. FAILED y REVIEW exigen decisión humana. Ante datos incompletos la conciliación vuelve a consultar el detalle, sin adjudicar instrucciones ni repetir efectos. La resolución manual de filas irrecuperables sigue pendiente.
