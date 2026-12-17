# F10.2B.2 · Permisos y eventos

Según el propietario y la [clasificación oficial](https://developers.mercadolibre.com.mx/es_ar/administra-proyectos-aplicaciones/permisos-funcionales), usuarios y comunicaciones pre y posventa tienen lectura y escritura. Facturación de venta y ventas y envíos tienen lectura. Publicación y sincronización, publicidad, métricas y promociones carecen de acceso. Las escrituras se deniegan internamente incluso si el proveedor las permite.

Se declararon orders_v2, messages con Created y Read, y payments. No dar por habilitados Items o Shipments. Un tópico es una suscripción, no una autorización para leer recursos. La recepción de Read no emite una marca de lectura. No solicitar permisos adicionales por anticipado. Guardar evidencia saneada por operación tras una autorización futura.
