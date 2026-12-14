# Límites de la entrega

- El catálogo se inicializa explícitamente en testing privado. No se ha cargado en el entorno habitual ni se importan productos reales. Los nueve artículos no son una copia de publicaciones reales.
- Los productos y sus variantes son maestros sintéticos de versión inicial. La API edita reglas, no altas libres de productos, SKU o publicaciones. No hay programación de vigencia futura, sincronización ni paginación de catálogo. Revisar volumen y retención antes de ampliar el uso.
- El bloqueo por ámbito serializa las operaciones. La evaluación usa bloqueo compartido de órdenes en orden estable para impedir que una escritura F09 intercale cabecera y líneas. El tamaño se limita a 50 órdenes. Un fallo del almacén requiere recuperar disponibilidad y reintentar con la clave original.
- Los resultados previos siguen ligados a su generación. No hay traslado automático tras revocación o cambio de vínculo. No se ingresa ningún dato de compradores ni se diseñan instrucciones por pieza.
- Las vistas históricas siguen mostrando su proyección anterior. No existe pantalla v11. Las decisiones de elegibilidad, mensajes, conversaciones y solicitudes están fuera de alcance.
- Continúan las barreras de F10.2A.2 para cualquier conexión comercial. No se inició F10.2B, F11.2, F11.3 ni F12. Nuevas fases y checkpoints requieren autorización del propietario.
