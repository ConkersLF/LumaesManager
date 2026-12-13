# Señales operativas

La instancia agrega alertas en memoria por categoría durante 60 segundos. Formato de cada entrada {"severity":"warning","at":1800000000000,"count":1}. El contador representa detecciones, no necesariamente incidentes únicos. No hay entrega externa, almacenamiento persistente ni confirmación de lectura.

|Severidad|Señales y reacción|
|---|---|
|critical|stop, desconexión, autorización no disponible o incierta, error de tarea, Redis y dependencia indisponible. Suspender, verificar y escalar|
|warning|expiry a menos de dos minutos, latency por encima de 1000 ms, quota por 429, backlog, trabajos fallidos y gap. Revisar capacidad y cursores|

El diagnóstico obtiene parte de las señales al consultarse. La memoria de transporte retiene hasta 512 intentos. La comprobación de salud expone el último resultado de tarea, sin garantizar credenciales ni conectividad futura. Una tarea que no figura puede estar detenida o sin iniciar. El supervisor externo deberá detectar ausencia de latidos o de HTTP, distinguir caída de PostgreSQL, caída del receptor y muerte de proceso, y conservar incidentes entre reinicios. Pendiente de infraestructura.
