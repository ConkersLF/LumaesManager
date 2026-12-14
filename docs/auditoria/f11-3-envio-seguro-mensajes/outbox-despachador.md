# Salida durable y BullMQ

El registro PREPARED es la bandeja de salida de PostgreSQL. La intención, sus claves y el evento inicial de auditoría se confirman antes de publicar. La decisión puede precederla. Si cae el proceso en ese intervalo se recupera la proyección y se reutiliza la evaluación vigente únicamente si la evidencia coincide.

dispatch comprueba activación, recupera reservas vencidas y aplica contrapresión desde cien trabajos en espera. Selecciona diez por defecto y hasta veinticinco por lote con FOR UPDATE SKIP LOCKED. Asigna un ticket UUID y vencimiento de treinta segundos. La cola fixture-engraving separada por ámbito contiene sólo id y ticket. Un intento por trabajo y retención acotada. El Worker de esta composición tiene concurrencia dos.

Si Redis pierde el trabajo o la publicación se interrumpe, una ejecución posterior de recover devuelve los estados previos a SENDING a PREPARED sólo con cero intentos. Un ticket anterior deja de ser válido. Los trabajos detrás de un corte no se eliminan. SENDING vencido se convierte en UNCERTAIN, nunca en una publicación nueva. El despachador no es un daemon instalado. El anfitrión privado debe invocar los ciclos de recuperación y despacho.

No hay confirmación distribuida de PostgreSQL y Redis. QUEUED registra la reserva SQL, no una prueba de que BullMQ recibió el trabajo. No se coloca texto, credenciales, comprador ni URL en la cola.
