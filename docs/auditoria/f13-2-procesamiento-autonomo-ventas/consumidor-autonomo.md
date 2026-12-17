# F13.2 · consumidor autonomo

Hay dos consumidores de BullMQ en modo de extracción acotada. El mediador solicita un trabajo solo tras validar SALES_CONSUME y SALES_READ. Comprueba el nombre de trabajo, claves exactas, UUID, jobId, alcance, tema, estado y vencimiento. Bloquea la obligación y cambia la instancia inicial de la reserva únicamente si la concesión coincide y nadie la ha tomado.

Sales.consume revalida el contexto antes de la consulta. Después de la respuesta se comprueban la conexión y la concesión en la transacción de efecto. Se serializa únicamente el recurso afectado y se verifica la reserva vigente antes de confirmar. El recibo liga el UUID del propietario, el trabajo y la instancia. Una respuesta perdida no habilita otra proyección. Un trabajo inválido se rechaza sin consultar recursos arbitrarios. La marca técnica de BullMQ ocurre después del commit.

