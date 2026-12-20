# F10.2B.3B.2A · Recorrido integral sintético

Proyecto lm2aaudit sin puertos, con red de salida interna, base propia y montajes de lectura de materiales sintéticos de b3a1synth. Se reutilizaron las claves del laboratorio sin Provision ni AddEgress. Se aplicaron migrate, guard y upgrade_v3 solo sobre esa base de ensayo.

Se adaptó temporalmente la sonda b3a1_db_probe del laboratorio. Se comprobó inicio OWNER por proxy, cookies y pestañas con retorno. Para el canje se usó una sesión sintética del coordinador con prepare, PKCE, callback y finish, mediador adicional conectado a la función SQL y transporte simulado en memoria. El panel confirmó la identidad. No se ensayó una llamada TLS pública ni un canje real desde Chromium.

|Resultado de ventanas independientes|Compatible|Permiso desconocido|
|---|---|---|
|Canje simulado|200|200|
|token_calls / me_calls|1 / 1|1 / 0|
|Estado|held y matches=true|rejected y scope_unexpected|
|Credenciales del flujo|Cifradas|Nulas|
|Operaciones externas simuladas computables|2|1|

En la primera se verificaron cuatro filas, dos internas y dos del mediador, una correlación, intento 1 y cero operaciones extra. En la segunda se verificó consumed, rechazo del segundo finish y tres respuestas acumuladas. Se ejecutó CloseAuthWindow tras cada ensayo y EgressDown al terminar. VerifyClosed confirmó PREPARACION. Backup y Verify en memoria restauraron temporalmente formato 2, generación 1 y un held descifrable. Se detuvo el proyecto sin borrar volúmenes.
