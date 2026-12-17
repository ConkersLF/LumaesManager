# F13.1 · modelo concesiones

OperationalGrant guarda versión de emisión, principal, negocio, vendedor, conexión, generación, entorno testing, huella de ámbito, época, capacidad, responsable, motivo y fechas. Las referencias a conexión y generación se separan para preservar el historial cuando la conexión cambie. Un índice parcial permite solo una concesión sin revocar. La versión global del principal aumenta incluso al revocar.

Se deriva INACTIVE sin concesión, REVOKED con fecha, EXPIRED por reloj PostgreSQL, STALE si el ámbito cambió, CONNECTION ante estado o binding inválido y STOP ante corte. ACTIVE requiere todas las comprobaciones. No hay reactivación implícita de una revocación. Incluso una concesión expirada debe cerrarse explícitamente antes de emitir la siguiente. Una parada reversible no borra la concesión.

OperationalReservation conserva trabajo, concesión, instancia, vencimiento y confirmación. OperationalAudit diferencia actor humano y ejecutor. Las cuatro tablas están en packages/database/extensions/f131.sql.

