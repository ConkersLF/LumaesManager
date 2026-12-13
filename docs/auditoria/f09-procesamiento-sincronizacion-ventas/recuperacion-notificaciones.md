# Recuperación mediante missed_feeds

[Documentación oficial de notificaciones](https://developers.mercadolibre.com.mx/es_ar/administra-proyectos-aplicaciones/productos-recibe-notificaciones), consultada el 12 de diciembre de 2026. La consulta GET requiere autorización de la aplicación. El historial incluye entregas fallidas tras ocho intentos en aproximadamente una hora y se limita a dos días. No es un registro completo de ventas.

Market prepara app_id, topic, limit y offset, además de site_id para items. La lista local admite orders_v2, shipments, payments, messages e items. Se contrasta aplicación, usuario, sitio disponible y formato del recurso. Los dos primeros tópicos tienen proyector. Los restantes quedan en revisión sin consultas de mensajes ni pagos independientes. No se envía acuse ni escritura comercial al consultar.

Sales.page en modo missed registra la ventana local de recuperación. No transmite filtros temporales inventados. Deduplica contra el mismo registro de recepción. Páginas sin ID fiable, fecha o paginación se bloquean y marcan hueco, sin avanzar. Una ventana anterior a 48 horas o discontinua señala necesidad de conciliación. El operador debe invocar reconcile por intervalos para recuperar el estado actual de las órdenes. No reconstruye necesariamente avisos intermedios, conversaciones o historial logístico perdido.
