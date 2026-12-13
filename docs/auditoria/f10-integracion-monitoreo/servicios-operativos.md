# Supervisión por conexión

|Tarea|Cadencia de revisión|Control|
|---|---|---|
|renew|30 s|Reserva por versión y resultado incierto|
|dispatch|1 s|Lote de hasta 20, frena desde 200 trabajos en espera|
|consume|Worker continuo, comprobación cada segundo|Una instancia por composición, reserva y efecto SQL|
|sync|3 min|Una página por turno, inicial o incremental|
|reconcile|1 h|Recorrido histórico acotado|
|missed|15 min|Recuperación de órdenes|

Operations.start y stop controlan cada nombre. shutdown cancela el calendario, espera tareas y cierra Worker y Queue. No hay autoinicio en producción. El registro de salud es local al proceso, con resultado y tiempos de cada tarea. Requiere vigilancia externa de latido y reinicio cuando el proceso desaparece. Un error de conexión Redis no equivale a un fallo terminal del evento.

Se conserva la cola independiente por ámbito de F09. Despachador y consumidor se terminaron realmente en hijos separados tras reserva y tras commit. Se recuperó la reserva mediante vencimiento provocado y se rechazó la entrega posterior al commit. SQL sigue siendo fuente durable. No se garantiza entrega única distribuida.
