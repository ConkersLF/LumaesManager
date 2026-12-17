# F13.1 · interruptor autoritativo

La concesión solo permite una operación interna. frontendOnly exige testing privado, simulación y ML_MODE disabled. La conexión debe estar vigente, CONNECTED y con permisos de lectura de órdenes y envíos. El valor del gate debe ser SNAPSHOT. Se compara la época y se aplica Interlock en simulación para orders con verificación de permisos físicos del fichero. Ausencia, STOP o incoherencia cierran el paso. Se preserva market_disabled.

El servicio de firma no escribe en esos ficheros. El controlador de pruebas puede inyectar fallos de forma explícita. El bloqueo de base serializa autoridad SQL, pero una escritura del gate después de la última lectura y antes del commit sigue siendo posible. F13.5 y F13.7 requieren coordinación de corte entre hosts.

