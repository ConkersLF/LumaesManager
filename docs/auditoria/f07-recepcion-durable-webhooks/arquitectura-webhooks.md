# F07 · Recepción durable

F01 identificó R2 en la ventana entre la escritura en PostgreSQL y queue.add. El receptor histórico POST /lab/events sigue asociado a IncomingEvent e IntegrationAccount y distingue ventas y diagnósticos de laboratorio. No se alteró ese circuito. Para notificaciones que todavía no tienen una cuenta comercial verificada se separan tabla, cola y consumidor. Se reutilizan Fastify, Prisma, las políticas F03, la sesión F04 para diagnóstico y BullMQ. El worker de ventas nunca recibe estos mensajes.

~~~mermaid
sequenceDiagram
  participant S as Emisor sintético
  participant A as API
  participant P as PostgreSQL
  participant D as Despachador
  participant Q as BullMQ
  participant W as Worker local
  S->>A: POST privado
  A->>P: INSERT o incremento de duplicados
  P-->>A: Commit de recepción y obligación
  A-->>S: 200
  D->>P: Reservar por lote con UUID
  D->>Q: Publicar identificadores y ámbito
  D->>P: Marcar encolado si conserva la reserva
  Q->>W: Entrega
  W->>P: Validar, cerrar y registrar efecto en una transacción
~~~

El flujo no espera Redis, OAuth, renew, una consulta al recurso ni el procesamiento de la venta. Un error al confirmar provoca 503, incluso si se desconoce el resultado real del commit. La reentrega con identidad estable permite resolver la ambigüedad.

## Fuentes públicas de Marketplace

Los dos enlaces iniciales de [notificaciones](https://developers.mercadolibre.com.mx/productos-recibe-notificaciones) y [seguridad](https://developers.mercadolibre.com.mx/productos-recibe-notificaciones/seguridad-apps) no pudieron abrirse directamente. Se consultaron extractos públicos indexados de las guías oficiales del mismo portal, sin llamadas comerciales.

- [Estructuras y tópicos](https://developers.mercadolibre.com.mx/en_us/free-shipping/products-receive-notifications). Los ejemplos cambian entre id y _id y algunas notificaciones omiten el identificador. Un ejemplo de messages muestra comillas inconsistentes. Se acepta solo JSON válido.
- [Recepción, reintentos e historial](https://developers.mercadolibre.com.mx/en_us/introduction-services/products-receive-notifications). Se describe la octava reentrega alrededor de una hora antes de considerar un aviso perdido. No se garantiza una cadencia exacta.
- [Seguridad de las aplicaciones](https://developers.mercadolibre.com.mx/en_us/manage-questions-answers/application-security). Recomienda HTTPS, restricciones de origen, límites y verificación posterior del recurso. No se confirmó una firma obligatoria aplicable a Marketplace. No se trasladó la especificación de Mercado Pago.

La documentación usa tanto máximo de 500 ms como menos de 500 ms. Se adopta el objetivo estricto de p99 inferior a 500 ms y se cuentan individualmente las respuestas mayores de 500 ms. Un objetivo estadístico no exime de revisar cualquier entrega lenta.
