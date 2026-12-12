# Modelo y retención

FixtureInbox combina recibo y obligación de outbox. Su UUID no identifica una venta. La operación INSERT ... ON CONFLICT DO UPDATE RETURNING es una transacción implícita de PostgreSQL. Al insertar nace PENDING con due inmediato. Al repetir incrementa duplicates sin reiniciar estado ni sustituir los metadatos originales. No existe un segundo insert de obligación susceptible de quedar huérfano.

Se registran ámbito, proveedor, indicador sintético, aplicación, vendedor, tema, identidad, recurso, acción, sent, reported, delivery del primer aviso y received del servidor. attempts cuenta reservas, failures fallos del consumidor y duplicates reentregas reconocidas. due controla el barrido, owner identifica la reserva, error contiene categoría fija y finished indica cierre. El índice status/due facilita la recuperación.

FixtureEffect utiliza el UUID del recibo como clave primaria y foránea. El efecto local es exclusivamente un marcador. El cierre y su inserción comparten transacción. Se conservan avisos y fallos para diagnóstico sin purga automática. El rol de aplicación carece de DELETE sobre esas tablas. BullMQ limita su historial a 500 éxitos y 500 fallos por política de limpieza. Antes de un uso real definir plazos aprobados, archivo, eliminación y horizonte de deduplicación. No se almacena cuerpo bruto, contenido de mensajes ni información de comprador.
