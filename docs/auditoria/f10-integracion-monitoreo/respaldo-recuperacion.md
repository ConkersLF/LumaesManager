# Restauración de laboratorio

Se transmitió pg_dump -Fc desde PostgreSQL de lumaf10b mediante tubería binaria a pg_restore --single-transaction --exit-on-error en lumaf10c. El destino contenía roles iniciales de prueba y una base nueva sin aplicaciones. No se guardó una copia en el repositorio. Se cotejaron recuentos y huellas de filas de las seis tablas antes de invalidar credenciales.

|Tabla|Filas conservadas|
|---|---:|
|SalesOrder|120|
|SalesLine|125|
|SalesNotice|428|
|SalesCursor|11|
|SalesEffect|224|
|SalesShipment|1|

Solo en la restauración aislada se estableció el indicador de sesión lumaes.restore=isolated y se ejecutó scripts/quarantine-restore.sql. El script exige lumaes_test. Revoca sesiones, desvincula ambos tipos de conexión, borra material cifrado operativo de las filas restauradas, cambia generaciones y pone 95 obligaciones PENDING o LEASED en REVIEW. Se confirmó cero pares reutilizables en ambas tablas. No volver a ejecutar sobre datos activos.

Tras la cuarentena se inició el entorno sintético del destino y se aprobó un flujo ficticio nuevo. Se volvió a consultar una orden pendiente en otro ámbito, se confirmó un efecto y se desvinculó. Las otras obligaciones no se reprocesaron automáticamente. La prueba separada de Redis confirmó nuevo despacho desde PostgreSQL.

Para respaldo real se requerirán cifrado independiente, catálogo de versiones, retención, integridad, custodia separada, simulacro fuera de línea y control de acceso antes de iniciar servicios. Si un refresh pudo consumirse después del respaldo, nunca reutilizarlo. Revocar y reautorizar según evidencia, conciliar y revisar casos en cuarentena. No se acreditó alta disponibilidad, continuidad sin pérdida ni failover.
