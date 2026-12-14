# Matriz de contratos y restricciones

Revisión de documentación pública para Mercado Libre México. Las variantes regionales de ruta del portal no garantizan que todas las funciones estén habilitadas en una cuenta MLM.

| Tema | Evidencia oficial | Decisión local y verificación pendiente |
|---|---|---|
| Pack y orden | [Gestión de packs](https://developers.mercadolibre.com.mx/es_mx/gestion-packs) describe relaciones de uno a varios pedidos | Verificar composición íntegra. La agrupación local sola no acredita cobertura |
| Lectura y efectos | [Mensajería posventa](https://developers.mercadolibre.com.mx/es_ar/mensajeria-post-venta) advierte del marcado al consultar por paquete y vendedor | F08 conserva tag=post_sale y mark_as_read=false. La visibilidad puede estar limitada por moderación |
| Sin pack | La misma guía describe el uso alternativo de un identificador de orden en algunos casos | El ensayo espera datos si falta pack. No se inventa equivalencia de conversación |
| Conversación y destinatario | La guía describe conversation_id y el cambio progresivo de destinatario hacia agentes según canal y país | Verificar arquitectura habilitada, país, identidad de agente y receptor efectivo. No inferir el destinatario del vendedor o comprador |
| Permisos | [Permisos funcionales](https://developers.mercadolibre.com.mx/es_ar/permisos-funcionales) distingue comunicación pre y posventa | Verificar grant y alcance real de lectura y escritura. El permiso simulado messages no acredita permiso de escritura |
| Motivo y opciones | [Motivos de contacto](https://developers.mercadolibre.com.mx/es_ar/preguntas-y-respuestas/motivos-para-comunicarse) muestra opciones condicionadas por disponibilidad | Comprobar motivo, opción, plantilla habilitada y cupo cap_available por compra. No asumir una cantidad constante |
| Texto y formato | [Gestión de mensajes](https://developers.mercadolibre.com.mx/es_ar/mensajeria-post-venta/mensajeria-post-venta) describe remitente, destinatario y texto y errores de longitud. Algunas opciones documentan 350 caracteres | La plantilla privada limita a 320 y respeta cualquier tope menor. Revisar conteo, opciones y formato específico. No extrapolar a todos los canales |
| Restricciones | La guía incluye moderación, mediaciones, permisos y logística Full antes de entrega | Pago confirmado por sí solo no autoriza comunicación |
| Confirmación | La documentación expone información de mensajes y estados | Conservar id, hora, hilo y resultado verificables. No considerar 200 o 201 como entrega o lectura |
| Errores | Las guías incluyen parámetros inválidos, acceso denegado, límites y conflictos | Clasificar por operación y significado. Una respuesta perdida o 5xx no descarta aceptación |
| Idempotencia | En las fuentes anteriores no se acreditó una garantía de idempotencia externa para cada opción | Deducción interna por negocio, propósito, órdenes, paquete y conversación. No reenviar por ausencia en una página |

El POST y la lectura de recibos de este laboratorio son exclusivamente privados y no describen URLs o capacidades comerciales. No se contactó una cuenta ni se validaron permisos mediante operaciones del canal.
