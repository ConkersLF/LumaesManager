# F12.6 · seguridad bff

POST /api/admin/catalog. Mantener mismo origen, cookie de sesión, protección CSRF del BFF, rol OWNER, gate SNAPSHOT, vínculo privado y permisos de lectura de órdenes y mensajes. El servidor determina ambiente, vendedor, conexión y generación. Se comprueba la sesión dentro de la transacción. commercial=false, automationAllowed=false y market_disabled permanecen. Cache-Control no-store. No enviar datos privados a telemetría, URL, almacenamiento persistente o registros. Descartar contenido al cerrar sesión.

|HTTP|Caso y respuesta del cliente|
|---|---|
|200|Leer outcome cuando exista y distinguir contenido inaccesible|
|400|Corregir forma, campos ajenos o tamaño de página|
|401|Sesión ausente o revocada, pedir autenticación|
|403|Origen no válido o autorización insuficiente, bloquear acciones|
|404|Referencia inexistente o ajena, no revelar titular|
|409|Conflicto de versión, autorización, confirmación o selección, releer|
|413|Reducir el cuerpo completo sin guardar fragmentos|
|503|API no disponible, preservar sólo la propuesta en memoria y consultar estado al recuperar|

Las sondas verifican los ocho códigos. Se detuvo sólo la API de auditoría para 503. Tras reanudar se descifraron de nuevo mensaje e instrucciones sintéticos. La bandeja omite texto, plan, cifrados y huella. Una clave de contenido ausente invalidó la proyección. No se utiliza la bandeja para autorizar una mutación. replyPage registra ReplyAudit y los accesos a planes y mensajes pueden registrar PieceAudit. La sonda de importación solicita explícitamente evaluate y no forma parte de la comprobación de lectura pura.
