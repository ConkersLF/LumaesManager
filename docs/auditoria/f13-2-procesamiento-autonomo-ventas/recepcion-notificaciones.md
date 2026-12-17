# F13.2 · recepcion notificaciones

La fuente sintética del agente genera un evento técnico por venta y lo entrega dos veces. Se valida la firma del origen autorizado, el contrato cerrado de campos, el UUID de evento, el tópico orders_v2 o shipments y el identificador decimal textual. El esquema de notificación no admite URL completa, vendedor, negocio o conexión. El mediador los determina por binding y genera la ruta admitida por missed.

Sales.receive y Sales.save insertan en SalesNotice con la clave de deduplicación original. Ante una repetición compatible aumenta duplicates. Una colisión de evento y recurso se desvía a revisión. El recibo PERSISTED se registra dentro de la misma transacción. La respuesta satisfactoria implica persistencia, sin prometer que la orden ya esté proyectada.

No hay webhook público. El modelo no acredita firmas ni compatibilidad de notificaciones oficiales. La identidad del generador sintético está autorizada expresamente para RECEIPT.

