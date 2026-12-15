# F12.1 · matriz contratos mensajes

Consulta pública del 14 de diciembre de 2026 en el portal de Mercado Libre México. Se utilizaron resultados indexados, incluso para páginas cuyo acceso directo no respondió. Las variantes de idioma del portal no acreditan permisos de una aplicación concreta.

| Función y fuente | Contrato público | Ensayo privado y límites |
|---|---|---|
| [Notificaciones](https://developers.mercadolibre.com.mx/en_us/products-receive-notifications) | messages distingue created y read. Una notificación no acredita el cuerpo ni el rol del autor. | Se admite created con identificador de evento UUID sintético y referencia hexadecimal F09. read se rechaza en este flujo. Sin inventar firma comercial. |
| [Mensajería posventa](https://developers.mercadolibre.com.mx/es_ar/mensajeria-post-venta) | GET por paquete y vendedor puede marcar leído. Se documenta mark_as_read=false. | F08 fuerza tag=post_sale y el indicador false. Se verifican ruta, vendedor y paquete. Sin conversión implícita de pedido en paquete. |
| [Detalle individual](https://developers.mercadolibre.com.mx/es_ar/descarga-de-categorias/mensajeria-post-venta) | GET /messages/{message_id} con tag=post_sale. | Bloqueado al no acreditar ausencia de marcado para esta variante. La identidad canónica servirá para una futura consulta autorizada. |
| [Participantes y adjuntos](https://developers.mercadolibre.com.mx/es_ar/mensajeria-post-venta) | Identidad de mensaje, from, to, fechas, conversation_id y referencias. El agente de mensajería puede cambiar la interpretación de participantes. | La prueba exige comprador y conversación acreditados por manifiesto independiente. Se reconocen metadatos acotados. No se asume que cualquier tercero sea el comprador. |
| [Mensajes pendientes](https://developers.mercadolibre.com.mx/es_ar/administra-proyectos-aplicaciones/mensajes-pendientes) | La consulta tiene paginación y riesgos de lectura. | Solo se ensayó paginación de la conversación. No se infiere ausencia por una página vacía. |
| [Permisos funcionales](https://developers.mercadolibre.com.mx/es_mx/permisos-funcionales) | El permiso depende de la aplicación y del recurso. | Sesión y conexión de ensayo con lectura, órdenes y mensajes. Verificar autorización real y alcance de cada recurso antes de producción. |
| [Errores y cuotas](https://developers.mercadolibre.com.mx/en_us/register-your-application/customer-data-access) | El portal ejemplifica HTTP 429 por cuota en otro recurso. | No se extrapolan sus cuotas a mensajes. F08 limita respuestas y gestiona autorización y errores HTTP. La ventana local de reintentos no es una política del proveedor. |

Pendientes comerciales: formato efectivo por modalidad logística, agentes, moderación, permisos, acceso a anexos, paginación máxima, idempotencia y garantías de entrega. No se realizó ninguna llamada comercial.
