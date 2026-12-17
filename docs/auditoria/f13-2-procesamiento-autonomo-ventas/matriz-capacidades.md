# F13.2 · matriz capacidades

El BFF acepta salesGrant con expected, reason PRIVATE_REVIEW, minutes de 1 a 60 y capabilities explícitas, distintas y acotadas. Se conserva el comando grant anterior para SALES_COUNT. La etiqueta SQL SALES_PIPELINE exige además la fila SalesPermission. Por sí sola no permite operaciones. Todas las fases comprueban ámbito, firma, revisión, expiración, conexión y corte.

|Capacidad|Responsabilidad permitida|Límite|
|---|---|---|
|SALES_COUNT|Recuento privado F13.1|Sin ejecución de la canalización|
|RECEIPT|Guardar una notificación de orden o envío|Sin consulta al proveedor|
|SALES_DISPATCH|Reservar y colocar referencia en BullMQ|No confirma el efecto|
|SALES_CONSUME|Tomar la reserva y confirmar la proyección|Exige SALES_READ|
|SALES_READ|Habilitar lecturas del adaptador dentro de otra operación|No existe consulta libre por URL|
|SALES_SYNC|Avanzar ventana incremental|Exige SALES_READ|
|SALES_RECONCILE|Revisar una ventana independiente|Exige SALES_READ|
|SALES_RECOVER|Recuperar una obligación vencida del mismo ámbito|No roba reservas vigentes|

SalesReceipt conserva la fase de cada efecto. OperationalAudit conserva concesiones, revocaciones y categorías de rechazo. No hay permisos de mensajes, cuentas, producción, contenido descifrado ni activación comercial.

