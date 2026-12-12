# Riesgos pendientes y contratos futuros

## R2

Mitigado para el nuevo flujo sintético. La obligación reside en PostgreSQL desde el acuse y puede reconstruirse sin depender de un trabajo de Redis. La ruta histórica /lab/events mantiene su doble escritura. No debe utilizarse como receptor productivo. No se declara cerrado R2 para tráfico comercial ni ante pérdida del propio almacenamiento PostgreSQL.

## F08 · Reconciliación futura

La [guía oficial de notificaciones](https://developers.mercadolibre.com.mx/es_ar/administra-proyectos-aplicaciones/productos-recibe-notificaciones) describe GET /missed_feeds con autorización Bearer y app_id. Conserva avisos perdidos hasta dos días. La [guía en inglés](https://developers.mercadolibre.com.mx/en_us/introduction-services/products-receive-notifications) documenta diez por defecto, limit y offset. Puede filtrarse por topic y, donde corresponda, por site_id, con llamadas separadas por sitio. Revisar cobertura y parámetros vigentes de cada tópico antes de activar. No se consultó el endpoint.

Diseño propuesto. Registrar cursores por aplicación, ambiente, sitio y tópico. Reanudar con solapamiento tras una interrupción, recorrer páginas limitadas y confirmar su avance después de persistir cada lote. Contrastar credenciales, negocio y vendedor. Normalizar messages del historial y variantes de identificador y tipo antes de entrar al mismo mecanismo de unicidad. No asumir que el ID del historial siempre es el del webhook. Ante duda conservar el aviso como independiente. Alertar antes de agotar la ventana, conciliar con estado autorizado si hay huecos y no asumir recuperación ilimitada. Un aviso que ya recibió 200 pero perdió su trabajo se recupera desde la bandeja local y no necesariamente desde missed_feeds.

## F09 · Consumo comercial futuro

Entrada propuesta mediante ID interno y versión de dominio verificada por F08. Releer estado autorizado del recurso, verificar permisos y reglas de negocio y definir claves de idempotencia por operación. No usar la mera notificación como orden de envío o comprobante de pago. Las operaciones externas necesitarán conciliación propia ante resultados inciertos.

## Bloqueos

Confirmar aprobación y permisos, identidad del emisor, esquemas y estabilidad de IDs, HTTPS, proxies, cuotas, retención y recuperación del primario. Probar fallos prolongados, saturación, latencia externa y cambios de reloj. Coordinar la futura revisión Git de UI v06 y F07. Sin implementación de F08 o F09 ni cambios del entorno habitual.
