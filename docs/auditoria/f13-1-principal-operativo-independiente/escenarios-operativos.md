# F13.1 · escenarios operativos

Resultados del arnés con PostgreSQL real en lumaaudit138. El primer registro partió sin concesión. Las repeticiones partieron con el último permiso revocado. Se verificó ausencia de permisos abiertos al cerrar.

|Caso|Resultado observado|
|---|---|
|A|Denegado con INACTIVE tras la primera alta sin permiso|
|B|Recuento privado autorizado y confirmado de 60 ventas|
|C|DISPATCH denegado por capacidad|
|D|Firma errónea rechazada con CREDENTIAL|
|E|Tras logout se mantuvo la autoridad operativa|
|F|La sesión expirada recibió 401 y la reserva independiente fue válida|
|G|Proceso Node sin navegador y con web detenida|
|H|Se venció la concesión en PostgreSQL durante una espera de bloqueo. Confirmación y nueva solicitud denegadas|
|I|Revocación impidió volver a reservar|
|J|Reserva anterior sin efecto tras revocar|
|K|Huella de vendedor y de negocio incorrectos denegadas|
|L|Generación y conexión distintas denegadas|
|M|Binding incompatible produjo CONNECTION|
|N|Huella de ambiente ajeno rechazada. Nunca se activó el ambiente comercial|
|O|STOP y otra época rechazados. Se cerró el gate con una confirmación en espera|
|P|Cliente dirigido a un puerto local sin PostgreSQL devolvió UNAVAILABLE. Sin detener el servidor compartido|
|Q|Con Redis realmente detenido, autorización positiva y negativa resueltas en PostgreSQL|
|R|Cambiar trabajo después de firmar o suplantar principal fue rechazado|
|S|Dos concesiones equivalentes produjeron un éxito y un conflicto|
|T|Doble revocación serializada. Sin reactivación por versión antigua|
|U|Dos instancias compitieron por el mismo trabajo y solo una confirmó|
|V|Verificador público usado como supuesta sesión rechazado con 401|
|W|GRANT no es capacidad ejecutable y el servicio no pudo autoasignarse derechos|
|X|COMMERCIAL denegado por contrato y mediador|
|Y|SEND rechazado antes de cualquier transmisión|
|Z|Nueva generación con binding actualizado dejó STALE la concesión original|

Los fallos se inyectaron mediante el controlador de laboratorio. Las credenciales del servicio nunca se utilizaron para alterar la base o los interruptores.

