# Condiciones para F10

|Capacidad|Bloqueo técnico obligatorio|Autorización externa requerida|
|---|---|---|
|Transporte|HTTPS con destino y método cerrados, TLS y nombre validados, sin redirecciones, límites durante streaming y descompresión, salida filtrada y pruebas de fallos|Aprobación del propietario para red y recursos concretos|
|Alta|Política por capacidad, aplicación, ambiente, negocio y vendedor. Nuevas identidades sin promover contratos. Migración revisada|Cuenta, aplicación MLM, permisos y consentimiento aprobados|
|OAuth|Ensayo HTTPS privado manager/api, cookie Strict de host, correlación de navegador, PKCE, state único, POST con CSRF, sesión original y redirect exacto. Excluir demo|Proveedor debe aceptar dominio y callback. Propietario aprueba certificados y despliegue|
|Custodia|Claves externas separadas y rotables, restauración aislada, invalidación de generaciones, renew con exclusión por versión y tratamiento de incertidumbre|Custodios y política de respaldo aprobados|
|Recepción|Verificar origen según mecanismo oficial y proxy confiable, límites, separación de canales, consumidores supervisados y reensayo de R2 con cortes y reinicios|Aprobar exposición y tópicos de la aplicación|
|Monitoreo|Lectura sin efectos, cuotas, pruebas de marcado, conciliación, alertas e interruptor de emergencia que corte entrada, despacho y salida|Autorizar ventana, vendedor, lecturas y operador de guardia|

Hoy solo se permiten contratos aislados. Antes de la primera autorización real ensayar revocación, restauración, pérdida de cola, rotación, apagado y rollback. Comenzar únicamente con identidad si se aprueba. No habilitar automáticamente receptor, mensajes, inventario, escrituras, grabado, operaciones financieras ni monitoreo. Solicitar autorización de fase antes de implementar.
