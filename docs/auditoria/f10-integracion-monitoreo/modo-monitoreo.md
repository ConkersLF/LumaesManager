# Monitoreo

La política permite únicamente las lecturas otorgadas, y por separado los POST de autorización y renovación necesarios para custodiar un enlace. La persistencia SQL local no otorga facultades de escritura externa. Se conserva automationAllowed=false, tanto en proyección como en diagnóstico.

Un GET de mensajes requiere [mark_as_read=false](https://developers.mercadolibre.com.mx/es_ar/gestiona-preguntas-respuestas/mensajeria-post-venta). Se comprueba en el plan y antes del socket. No existe detalle individual habilitado. No enviar mensajes, marcar, modificar precios, inventario, órdenes, envíos, cancelar ni operar sobre pagos.

Para F11, resolver primero la relación de paquete, vendedor, conversación y líneas por ámbito autorizado. Leer únicamente metadatos permitidos, comprobar restricciones, pago, cancelación, clasificación por variante y evidencia de instrucciones existentes. Separar la futura autorización de enviar y la obligación idempotente por compra y finalidad. No se implementó ese motor.
