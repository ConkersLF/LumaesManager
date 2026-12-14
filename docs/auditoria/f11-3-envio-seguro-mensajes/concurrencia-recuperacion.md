# Concurrencia y recuperación

El bloque V de la suite final procesó 100 evaluaciones e intenciones distintas, 100 trabajos en BullMQ, 200 participantes de consumo, 100 solicitudes recibidas y 100 confirmaciones privadas. Cero duplicados, incertidumbres, reintentos de transmisión o errores en ese bloque. Las dos llamadas consume compiten por el mismo id y ticket con cambio condicional en PostgreSQL. Los tickets se extraen del broker para controlar el intercalado. A verifica por separado la ruta de consumo autónomo.

En el archivo completo de F11.3 el proveedor contó 120 recepciones POST con 120 identificadores distintos. Incluyen errores y casos negativos deliberados. Al cerrar la generación inicial había 110 CONFIRMED, 10 UNCERTAIN, 2 STALE, 1 ACCEPTED, 1 REJECTED, 1 BLOCKED, 1 CANCELLED y 1 QUEUED. No todas las intenciones intentaron transmitir. Una intención adicional de prueba quedó PREPARED en la generación nueva al revocar la sesión.

Se rechazaron nueve reprocesamientos explícitos del ticket después de un intento en los ensayos de respuesta y reinicio, además de las cien carreras de consumo. El caso O pasó por UNCERTAIN y se confirmó por consulta sin repetir POST. Los diez inciertos de la foto final incluyen pruebas deliberadamente interrumpidas. No representan diez entregas demostradas.

La interrupción P usó un hijo Node aislado, IPC y una señal de terminación real al observar la transmisión después de que el proveedor aceptara, antes de guardar el resultado. PostgreSQL retuvo SENDING. Se adelantó el vencimiento sólo en la base desechable, se recuperó como UNCERTAIN y un consumidor nuevo rechazó el ticket. Otras interrupciones se indujeron mediante puntos de fallo antes y después de crear la intención, tras reserva, validación y armado. Se eliminó un trabajo sintético individual de la cola de prueba para simular pérdida, sin borrar volúmenes ni datos del propietario.

Los resultados no acreditan entrega exactamente una vez fuera del ensayo. SQL, Redis y HTTPS no comparten una transacción.
