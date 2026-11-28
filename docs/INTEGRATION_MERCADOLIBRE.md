# Integración con Mercado Libre México
Adaptador simulado inicial; el real permanece deshabilitado. Esta revisión del 2026-11-28 cubre documentación pública. Los permisos efectivos del vendedor y la habilitación de su aplicación siguen pendientes.

| Clasificación | Alcance y referencia oficial consultada el 2026-11-28 |
|---|---|
| Confirmada documentalmente | OAuth por código, redirect URI registrada, state de un solo uso asociado a sesión y refresh token rotatorio de un solo uso. PKCE según configuración. [Inicio in-house](https://developers.mercadolibre.com.mx/es_mx/primeros-pasos-in-house) |
| Confirmada documentalmente | El canal notifica cambios por POST. orders_v2 cubre modificaciones de ventas y hay notificaciones de mensajes. Persistir y responder HTTP 200 rápidamente; la consulta posterior recupera datos autorizados. [Notificaciones](https://developers.mercadolibre.com.mx/productos-recibe-notificaciones/) |
| Sujeta a permisos | Publicación/sincronización, ventas/envíos y comunicación tienen autorizaciones funcionales. La cuenta definirá recursos y acciones accesibles. [Permisos](https://developers.mercadolibre.com.mx/es_mx/permisos-funcionales) |
| Confirmada en el catálogo | Publicaciones y variantes evolucionan hacia User Products; comprobar representación de los artículos concretos antes de mapear a SKU. [Productos](https://developers.mercadolibre.com.mx/es_mx/publica-productos) |
| Sujeta a restricciones comerciales | Primer contacto del vendedor en el contexto de un paquete exige motivo disponible. Comprobar cupo, modalidad y formato permitido por venta. REQUEST_VARIANTS tiene texto predefinido para MLM cuando aplica. Una plantilla interna jamás amplía la elegibilidad. [Mensajería](https://developers.mercadolibre.com.mx/es_mx/que-es-mensajeria) · [Motivos](https://developers.mercadolibre.com.mx/es_ar/gestiona-preguntas-respuestas/motivos-para-comunicarse) |
| Pendiente de verificar | Permiso de automatizar el caso específico, ventanas vigentes, modalidades logísticas, identificadores de conversaciones, evidencia de entrega/ausencia, límites por recurso, autenticidad del webhook, paginación y marca de actualización. Validar en F9 con autorización explícita |
| Simulado internamente | Estados de elegibilidad, reloj, respuestas guionizadas y fallos inyectados del laboratorio. [Simulador](SIMULATOR.md) |

## Frontera de confianza
Puertos internos para consultar venta, publicación, envío, conversación y elegibilidad, despachar y conciliar. Devolver datos normalizados, evidencia y capacidad desconocida donde corresponda. Asociar pack, pedido y vendedor; un pack puede tener varias ventas. Solo consultar recursos construidos desde identificadores validados y host permitido. Rechazar cuentas o aplicaciones ajenas. Confirmar mecanismo oficial de verificación antes de exposición pública.

Callback OAuth previsto en https://api.lumaes.store/auth/mercadolibre/callback. Separar sesión administrativa y grant del canal. Una sola renovación por cuenta con exclusión y escritura atómica del nuevo par cifrado. Si la respuesta se pierde después de consumir el refresh, intervenir y reautorizar. Nunca enviar tokens al navegador.

401 en lectura: renovar una vez y revalidar. 403: detener y registrar permiso faltante. 429: atender Retry-After si existe, reducir concurrencia por cuenta. Lecturas con 5xx o timeout: espera exponencial con jitter y presupuesto acotado. Para escrituras aplicar [conciliación](AUTOMATION.md). Reconciliar por ventanas solapadas paginadas, guardar cursor solo al persistir página completa y deduplicar. Verificar el mecanismo documental de cada recurso antes de fijar endpoints o asumir historial completo.

## Contratos revisados para fase 3 · 2026-11-28

Todos los endpoints /sim y /lab son contratos internos provisionales. No se consultó una cuenta real. La lectura directa de varias páginas devolvió HTTP 403; el índice de búsqueda permitió contrastar motivos y restricciones con documentación oficial. Las referencias de F1 conservan su alcance original.

| Recurso | Evidencia y clasificación | Pendiente antes de un adaptador real |
|---|---|---|
| OAuth y usuarios | Flujo de código y renovación documentados en [inicio in-house](https://developers.mercadolibre.com.mx/es_mx/primeros-pasos-in-house). Identidad de prueba y tokens fixture exclusivos del laboratorio | Validar grants, identidad, revocación y rotación efectiva con usuarios autorizados |
| Ventas y notificaciones | La [guía de notificaciones](https://developers.mercadolibre.com.mx/productos-recibe-notificaciones/) describe avisos sobre recursos. Nuestro POST /lab/events, orden de entrega y clave son internos | Suscripciones, firma si procede, política de redelivery y consultas por cuenta |
| Publicaciones y variaciones | [Productos](https://developers.mercadolibre.com.mx/es_mx/publica-productos). SKU sintético, variantes y atributo interno de grabado se mantienen separados | Representación aplicable a los productos del vendedor |
| Envíos | Acceso sujeto a [permisos funcionales](https://developers.mercadolibre.com.mx/es_mx/permisos-funcionales). Fechas y estados de /shipment son ficticios | Campos, plazos y modalidad logística del vendedor |
| Conversaciones y posventa | [Motivos para comunicarse](https://developers.mercadolibre.com.mx/en_us/manage-sales/reasons-to-communicate) documenta motivos disponibles, cupo y plantillas en MLM, con variaciones por modalidad. /eligibility y /history son internos | Permiso de contacto por venta y evidencia disponible para conciliar |
| Adjuntos | Archivos pequeños y MIME controlados, exclusivamente simulados | Validar tipos, tamaños, autorización y descarga mediante documentación y pruebas autorizadas |
| Límites y errores | 429 y Retry-After en esta suite son fixtures controlados | Presupuesto real por recurso, cabeceras y condiciones de reintento |
