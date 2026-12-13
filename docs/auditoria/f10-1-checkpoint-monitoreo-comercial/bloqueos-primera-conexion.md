# Primera conexión comercial · bloqueada

Cada fila sigue pendiente. La evidencia de contrato sirve como referencia para una revisión futura.

|Responsable|Requisito|Evidencia necesaria antes de habilitar|
|---|---|---|
|Ingeniería|Gateway y BFF|Sesión de propietario, negocio y generación comprobados extremo a extremo|
|Ingeniería|OAuth entre sitios registrables diferentes|Navegador privado con retorno positivo y negativos de state, sesión y origen|
|Ingeniería|Transporte efectivo y salida|Destino aprobado, lista de salida restringida y verificación independiente de TLS y cuotas|
|Ingeniería|Origen de notificaciones|Validación confiable en el perímetro y rechazo de suplantación|
|Ingeniería|Migración de alta|Plan separado, revisado y autorizado que mantenga aislados los registros contractuales|
|Ingeniería|Renew definitivo|Coordinación entre réplicas, custodia y recuperación de incertidumbre demostradas|
|Infraestructura|HTTPS, proxy y dominios|Cadena de confianza, hosts aislados y cabeceras saneadas|
|Infraestructura|Secretos y Redis|Gestor externo, rotación, cifrado y aislamiento de red y permisos|
|Infraestructura|Supervisión y alertas|Supervisor independiente, latidos y alertas persistentes con escalado|
|Infraestructura|Respaldo operativo|Restauración ensayada con objetivos de tiempo y pérdida aprobados|
|Infraestructura|Interruptor distribuido|Revocación de época y corte confirmado en todas las réplicas|
|Infraestructura|Administración pública|Autenticación reforzada antes de exposición|
|Mercado Libre|Aplicación y permisos|Aprobación y alcance efectivo comprobados|
|Mercado Libre|Redirect URI y tópicos|Coincidencia exacta y suscripciones autorizadas|
|Mercado Libre|Límites y condiciones|Cuotas, uso permitido y políticas vigentes documentadas|
|Propietario|Cuenta y vinculación|Cuenta identificada y autorización expresa para vincular|
|Propietario|Capacidades y ventanas|Consentimiento granular y horarios de consulta aprobados|
|Propietario|Receptor|Aprobación específica para recibir notificaciones comerciales|

Mantener market_disabled, ML_MODE=disabled y la prohibición de escritura, envío, marcado de lectura y automatización. No convertir datos de contrato en comerciales.
