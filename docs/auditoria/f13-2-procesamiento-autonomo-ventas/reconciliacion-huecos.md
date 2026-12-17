# F13.2 · reconciliacion huecos

SALES_RECONCILE y SALES_READ habilitan un recorrido independiente cada diez minutos sobre una ventana sintética de una hora. El proveedor devuelve 12 órdenes de control ausentes del generador de notificaciones. La consulta se reanuda mediante el cursor de reconciliación. Las revisiones ya proyectadas no deben producir un segundo efecto.

La reconciliación se basa en volver a materializar obligaciones de una ventana y aplicar las comprobaciones de versión del motor. No presupone que el proveedor garantice cobertura completa. El estado del cursor, los pendientes, los efectos y las ventas proyectadas se cotejan en la auditoría. No hay reparación directa de filas comerciales mediante SQL. Las señales gap y reconcile se conservan para revisión. No se modificó missed_feeds ni se lo convirtió en un servicio permanente.

