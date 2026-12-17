# F13.1 · matriz capacidades

|Acción|Decisión en F13.1|
|---|---|
|SALES_COUNT|Única permitida. Recuento de SalesOrder para la huella autorizada. Sin detalle ni descifrado|
|Despacho y consumo|Pendientes de F13.2 con permisos separados|
|Sincronizar, reconciliar y recuperar|Pendientes de alcance y límites independientes|
|Leer catálogo y evaluar reglas|Pendientes de F13.3 sin escritura arbitraria|
|Preparar decisiones, transmitir y procesar respuestas|Bloqueadas. Exigir evidencia, idempotencia y recepción activa|
|Administrar usuarios, OAuth, DNS, instrucciones y producción|Fuera del dominio de servicio|

La validación positiva se repite en el contrato administrativo, la restricción SQL y el mediador. No hay comodines, permisos implícitos de escritura ni interruptores comerciales derivados de este permiso.

