# F13.2 · despachador autonomo

SALES_DISPATCH autoriza una reserva por turno. Sales.reserve usa FOR UPDATE SKIP LOCKED con prioridad por fecha e identificador. El modo autónomo toma solo PENDING. Las vencidas pasan primero por SALES_RECOVER. La reserva genera un UUID nuevo, incrementa intentos y vence a los 30 segundos. OperationalReservation y el recibo RESERVED quedan vinculados antes de confirmar la transacción.

Se revalida el permiso antes de añadir a BullMQ. El jobId deriva de la obligación y su propietario. El contenido solo incluye id y owner. Redis no recibe permiso, contenido de ventas, credenciales ni datos de compradores. Si Redis no acepta el trabajo, el recibo prueba la reserva y nunca se interpreta como confirmación comercial. La recuperación posterior parte de PostgreSQL.

