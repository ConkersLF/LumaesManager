# F13.2 · revocacion corte

El orden de autoridad se establece en PostgreSQL. El mediador comprueba firma, concesión, versión, lista de capacidades, scope, reloj, generación, conexión, permisos de lectura, estado del gate e Interlock. Repite el control antes de despachar, antes de leer y en el cierre transaccional. Los efectos internos mantienen el bloqueo compartido de autoridad mientras se escriben los datos. No se mantiene un bloqueo durante HTTPS.

Con una reserva pendiente, el administrador revocó explícitamente desde la web de 139. Cien solicitudes posteriores alternando despacho y consumo fueron denegadas. La reanudación requirió otra concesión aprobada. La prueba anterior de F13.1 comprobó también vencimiento y STOP durante una espera de bloqueo.

Si la confirmación se serializa antes de la revocación, el efecto anterior permanece. Un archivo de gate puede cambiar tras la última lectura y antes del commit. No existe atomicidad entre un cambio del sistema de archivos, una petición externa y PostgreSQL. La coordinación de cortes y épocas entre hosts corresponde a F13.5 y F13.7.

