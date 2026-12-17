# F13.2 · supervision preliminar

El mediador emite un evento inicial, muestras de persistencia, despacho y confirmación, transiciones de cursor y latidos cada 30 segundos. El latido incluye aceptaciones, repeticiones, despachos, consumos, confirmaciones, recuperaciones, errores, estados de SalesNotice y número de cursores con huecos. Si no se puede leer la base se señala dependencia no verificable.

Los contadores del proceso se reinician al recrearlo. Los recibos, reservas y estados de PostgreSQL permiten contrastar su actividad. Un rechazo puede ser intencional en una prueba de fallo. Las categorías de error se agrupan en memoria y las denegaciones relevantes se condensan por revisión y minuto en OperationalAudit. El instante del último evento o latido indica la última observación local. Sin servicio permanente de alertas ni garantía de detección distribuida.

