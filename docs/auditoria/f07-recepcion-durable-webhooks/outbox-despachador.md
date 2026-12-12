# Despacho, reserva y recuperación

El proceso inbox integra un despachador y un Worker BullMQ dedicado con concurrencia cuatro. Varias réplicas pueden competir. El barrido recorre hasta 20 filas vencidas ordenadas por due e id con FOR UPDATE SKIP LOCKED y UPDATE RETURNING. Un lote completo continúa sin pausa. En los demás casos vuelve a consultar en 500 ms.

| Transición | Condición |
|---|---|
| PENDING, LEASED o QUEUED → LEASED | due alcanzado. Reserva nueva por 30 segundos y contador de despacho incrementado |
| LEASED → QUEUED | queue.add confirmado y mismo propietario. Nueva revisión en dos minutos |
| LEASED → PENDING | Error al publicar. Demora exponencial limitada a 60 segundos |
| LEASED o QUEUED → DONE | El consumidor gana la comparación de dueño, ámbito y vigencia y confirma el efecto |
| LEASED o QUEUED → PENDING | Fallo transitorio del consumidor, demora progresiva |
| LEASED o QUEUED → FAILED | Fallo permanente o quinto fallo de procesamiento. Diagnóstico retenido |

Los plazos de revisión no certifican que Redis conserve el trabajo. Un QUEUED vencido se vuelve a reservar incluso si la cola conserva una copia. El jobId concatena UUID de recibo y propietario. Repetir la misma reserva usa la misma identidad. Un nuevo propietario obtiene otra. Los datos de cola son id, owner y scope. Sin payload ni credenciales. El despacho fallido por infraestructura sigue siendo recuperable aunque supere cinco intentos. No se agota la obligación por una caída prolongada de Redis.

Riesgos residuales: si la cola tarda sistemáticamente más de dos minutos, aumentan reentregas y trabajo obsoleto. Monitorizar antigüedad, latidos del servicio y sincronización de relojes. Ajustar capacidad y reservas antes de tráfico externo. PostgreSQL y Redis no comparten transacción.
