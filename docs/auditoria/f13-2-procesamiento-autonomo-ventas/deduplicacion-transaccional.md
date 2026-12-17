# F13.2 · deduplicacion transaccional

Se conservan tres controles distintos del sistema. SalesNotice deduplica eventos por alcance y tema. BullMQ utiliza un identificador por reserva. SalesEffect mantiene la identidad del efecto por ámbito, propósito, recurso y revisión. El recibo operativo registra el resultado del comando sin reemplazar estas barreras.

El cambio a DONE, la actualización de SalesOrder y SalesLine o SalesShipment, SalesEffect, la confirmación de la reserva y el recibo se escriben en una transacción. Si falla cualquier comprobación, no quedan confirmaciones parciales. Una restricción adicional impide dos recibos de consumo para la misma obligación. Las lecturas físicas y los intentos de despacho pueden repetirse. Se evita duplicar el efecto observable en las condiciones medidas, sin prometer ejecución física única.

