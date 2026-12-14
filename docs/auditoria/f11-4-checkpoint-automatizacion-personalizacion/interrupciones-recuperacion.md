# F11.4 · interrupciones recuperacion

La suite cubrió caída antes y después de persistir, pérdida de ticket, reserva y validación interrumpidas, expiración, cancelación concurrente, revocación, respuesta perdida o tardía y muerte real de un hijo tras transmisión. Antes de SENDING se recupera la reserva vencida sin intento. Después queda UNCERTAIN. La respuesta tardía no habilita confirmación con una reserva vencida. O verifica conciliación por lectura y P la muerte real. No se reenvía automáticamente.

## Sonda física independiente

El archivo outage.test.ts no se distribuye en el commit. En el contenedor API desechable, tras Vitest, se usó el montaje lógico de private-flow.test.ts en una prueba adicional. Crear dos intenciones, extraer el ticket de la primera, detener Redis y exigir rechazo del despacho en cola nueva. REDIS_DURABLE verificó ambas filas. Restaurar Redis hasta healthy. Detener PostgreSQL y consumir el ticket. POSTGRES_BLOCKED exigió rechazo y cero llamadas. Restaurar hasta healthy. SQL_RESTORED exigió dos filas sin intento y al menos dos eventos para la primera.

Forzar expiración de la reserva de prueba, recuperar, comprobar que el ticket viejo devuelve false y publicar en cola nueva. RECOVERED_TWO confirmó exactamente dos identificadores, dos llamadas, dos CONFIRMED con un intento y crecimiento de la auditoría. Son dos POST adicionales fuera de los 120 del test principal. No se alteraron servicios habituales.
