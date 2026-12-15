# F12.1 · procesamiento durable

receive valida el contrato de testing, la sesión y la generación. Sales.replyNotice usa la validación y persistencia F09. Al confirmar quedan registrados aviso, fuente y auditoría en una transacción. No se precisa Redis para ese commit. Una entrega del mismo evento no crea otra obligación. La colisión de eventos conserva la política REVIEW.

reserve toma hasta 50 pendientes o reservas vencidas mediante FOR UPDATE SKIP LOCKED. La reserva dura 30 s. dispatch publica exclusivamente id y owner con el identificador de la reserva como jobId. El consumidor vuelve a validar actor y generación, consulta fuera de la transacción y confirma solo si la reserva sigue vigente. Las colas de ventas excluyen messages. La reanudación exige una invocación posterior de dispatch o reserve.

Una lectura no verificable retorna a PENDING con espera exponencial y pasa a REVIEW con fuente BLOCKED al quinto intento observado. Un fallo de publicación deja la reserva recuperable al expirar. Los accesos denegados no convierten evidencia antigua en autorizada. No se instaló un servicio residente.
