# Lectura sin cambios comerciales

La lista cerrada de consultas admite únicamente GET. Los dos POST OAuth se reservan a custodia y no forman parte del monitoreo. No hay métodos de mensajería saliente, marcado, cancelación, cambio de stock, publicación, venta ni envío.

Para conversación por paquete se fuerza tag=post_sale y mark_as_read=false en cada página. Se comprueba el vendedor en la ruta de estado y en cada mensaje. Solo se proyectan metadatos. Se conservan estado, subestado y canal disponible. restrictionsKnown=false y canSend=false impiden interpretar una conversación activa como autorización. No se sigue ninguna ruta recibida. Se bloquea el detalle individual hasta documentar una lectura inocua.

La prueba comprueba el plan preparado. La ausencia efectiva de marcado en el proveedor deberá comprobarse por separado en un entorno autorizado antes de monitorear. Véase la [matriz](matriz-endpoints-permisos.md).
