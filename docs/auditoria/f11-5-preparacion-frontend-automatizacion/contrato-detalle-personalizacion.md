# F11.5 · contrato detalle personalizacion

La venta se valida en SalesOrder por scope y external. Se consultan evaluaciones que contienen la orden y se enlazan decisiones por evaluation e intenciones por request dentro del mismo ámbito. La respuesta incluye pack, resumen de cantidades, referencias de reglas, borradores e historial de auditoría. Orden inexistente o ajena devuelve 404. Orden conocida sin evaluación devuelve lista vacía. No se crean solicitudes.

| Estado | Presentación |
|---|---|
| WAITING_PAYMENT | Esperando pago |
| CANCELLED | Venta cancelada o intención cancelada según entidad |
| NOT_REQUIRED | Sin personalización |
| WAITING_DATA | Información insuficiente |
| WAITING_CONVERSATION | Conversación pendiente |
| MANUAL_REVIEW | Revisión manual de decisión, reservado en intención |
| ALREADY_REQUESTED | Solicitud previa |
| ALREADY_PROVIDED | Personalización previamente proporcionada |
| DRAFT_READY | Borrador preparado |
| PREPARED | Intención registrada |
| QUEUED | En cola |
| RESERVED | Reservada |
| VALIDATING | Validando |
| SENDING | Transmitiendo |
| ACCEPTED | Aceptada por simulador |
| CONFIRMED | Confirmada en ensayo privado |
| REJECTED | Rechazada |
| UNCERTAIN | Resultado incierto |
| BLOCKED | Bloqueada |
| STALE | Obsoleta |

Un borrador no indica envío. Una confirmación privada no prueba entrega o lectura.
