# Contratos futuros sin ejecución

~~~mermaid
flowchart LR
 W[Webhook] --> I[Inbox comercial y obligación SQL]
 I --> Q[BullMQ con ID interno]
 Q --> V[Validar generación y reclamar]
 V --> M[Lectura autorizada Market]
 M --> O[Observación normalizada]
 O --> L[Líneas y piezas]
~~~

F09 deberá crear tablas comerciales separadas de FixtureInbox y FixtureEffect, validar origen y titularidad del evento, y publicar en https://api.lumaes.store/webhooks/mercadolibre únicamente tras autorización. No usar /lab/events. Confirmar recepción tras persistencia de evento y outbox en una transacción. Clave única por conexión, generación, ambiente, tópico e ID de evento. Encolar solo obligationId, reconstruir desde SQL tras fallo de Redis o reinicio, reclamar con vencimiento e intento y descartar generaciones obsoletas. Confirmar observación y efecto idempotente bajo clave única en transacción. Repetir ensayos de caída y duplicación con tablas comerciales. R2 sigue abierto.

La notificación es una pista. F09 debe consultar de nuevo y entregar un sobre con negocio, conexión, generación, vendedor, sitio, fecha observada, calidad, orden, estados, pagos, moneda, líneas, cantidades y referencias opcionales de paquete y envío. Asociar conversaciones por relaciones comprobadas. Una orden puede agrupar varias líneas, piezas y relaciones. No deducir una conversación por orden.

F10 requerirá catálogo versionado por publicación, variante y SKU que distinga productos sin grabado, con grabado y sin clasificar para lapiceros, destapadores, memorias USB, posavasos, termos y otros artículos. Estabilizar identidad de línea frente a reordenamientos antes de identificar piezas. Mantener una obligación única por negocio, venta, línea estable, unidad y finalidad. Revisar cambios de regla sin duplicar solicitudes. Ambigüedad, cancelación, estado desconocido o pago incompleto requieren revisión. No hay decisiones ni mensajes automáticos en F08.
