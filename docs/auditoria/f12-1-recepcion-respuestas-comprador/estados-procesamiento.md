# F12.1 · estados procesamiento

SalesNotice pasa de PENDING a LEASED, luego DONE o recuperación a PENDING. Una obligación terminal de revisión no se despacha automáticamente. ReplySource parte en PENDING. RECEIVED es un evento de auditoría tras la primera inserción. Las nuevas observaciones generan DUPLICATE o CONFLICT.

| Resultado | Significado |
|---|---|
| CORRELATED | Compra verificada, incluso sin solicitud anterior |
| UNMATCHED | Sin venta conocida para el paquete |
| AMBIGUOUS | Varios candidatos, sin elección automática |
| MANUAL_REVIEW | Paquete incompleto o evidencia contradictoria |
| BLOCKED | Cancelación o agotamiento de consultas |
| STALE | Reservado en esquema. Una reserva obsoleta se rechaza sin reescribir evidencia vigente |

Las observaciones posteriores son independientes. La consulta conserva recorded y puede presentar BLOCKED ante cancelación posterior. No existen estados de producción o grabado finalizado.
