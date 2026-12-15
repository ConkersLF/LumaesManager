# F12.1 · concurrencia recuperacion

El bloque E usó 100 identidades, con dos eventos distintos por identidad y dos participantes concurrentes por ciclo. Se esperaron ambas recepciones y ambos consumos en PostgreSQL. Se verificaron 200 avisos DONE, 100 filas canónicas, 100 duplicados detectados, cero duplicados canónicos adicionales, 100 identidades correlacionadas (200 observaciones), cero ambigüedades, pendientes, errores, marcados y escrituras de salida en el bloque. Se comprobaron las 200 solicitudes GET y el indicador mark_as_read=false.

En el conjunto de la ejecución final, aislado por el último tenant sintético, PostgreSQL mostró 125 identidades distintas en 125 mensajes. Entre las observaciones hubo 221 CORRELATED, 4 UNMATCHED, 2 MANUAL_REVIEW, 1 AMBIGUOUS y 1 BLOCKED. Las 229 observaciones no son mensajes adicionales. No había avisos vinculados en PENDING o LEASED.

Se separaron recepción y reserva entre instancias, se retiró un trabajo BullMQ de ensayo y se recuperó mediante nueva reserva y Worker. Se probaron interrupciones en read, beforeCommit y committed. Un hijo Node real se terminó con SIGKILL tras consultar y antes del guardado. Se forzó la expiración solo de su reserva en la base desechable y se verificó el rechazo del ticket viejo. También se ejercitó una lectura que vence y una respuesta vacía seguida de paginación.

Indisponibilidad simulada con conexiones locales a puerto cerrado para Redis y PostgreSQL. Se usaron servicios reales para las transacciones, cola y recuperación. No se apagaron los servidores habituales. No se garantizan entregas externas exactamente una vez.
