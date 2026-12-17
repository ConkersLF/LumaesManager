# F13.2 · recuperacion obligaciones

El recuperador selecciona una reserva vencida por turno con SALES_RECOVER, ámbito vigente, orden por vencimiento y SKIP LOCKED. Se excluyen reservas vigentes y temas ajenos. El cambio a PENDING o FAILED y el recibo RECOVERED son transaccionales. El siguiente despacho asigna otro owner. El consumidor anterior no satisface la coincidencia exigida por SalesNotice y OperationalReservation.

El laboratorio dejó una reserva tras indisponibilidad del proveedor, otra tras revocar, otra al terminar el proceso durante una lectura y otra por detención real de Redis. Se recuperaron las cuatro y se observaron dos intentos en cada caso. Una operación ya confirmada se mantuvo en DONE al reiniciar. Una obligación de otra generación no se reclama en el nuevo ámbito. El historial de intentos sigue disponible al revisar las reservas y recibos.

