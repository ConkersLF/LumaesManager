# Lecturas de ventas

GET /admin/sales admite limit entero de 1 a 50, predeterminado 20, y offset entero de 0 a 10000, predeterminado 0. Orden descendente por observación y luego UUID ascendente. GET /admin/sales/{external} usa identificador numérico textual de 1 a 30 cifras sin paginación por parte del cliente. Ambos requieren sesión activa de propietario y contexto de conexión vigente. La consulta selecciona exclusivamente SalesOrder del ámbito autorizado.

200 devuelve source=contract, commercial=false y rows. external es texto. status conserva el estado del proveedor. pack, shipment, currency y total pueden ser null. Importes se transportan como cadenas. payments conserva ID, orden, estado raw y known, importe, pagado, moneda y aprobación disponibles. cancellation es objeto vacío o grupo y código. quality, reconcile, reasons, synced y automationAllowed completan la fila.

Detalle devuelve una fila con lines activas. Campos item, variation y sku opcionales cuando no se conocen estos dos últimos, quantity y price decimales textuales, classification y quality. No suministra nombre de comprador, mensajes, direcciones, conteo global de paginación ni acciones. Un detalle ausente devuelve 404. Parámetros numéricos inválidos dan 400. Aplican las restricciones y errores del [diagnóstico](contrato-diagnostico.md).
