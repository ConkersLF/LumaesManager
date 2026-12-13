# Receptor sintético F07

La suite inbox completó 35 pruebas. En 100 ciclos, con dos despachadores y dos consumidores, se recibieron 300 entregas HTTP para 100 notificaciones únicas y 200 duplicados. Quedaron 100 obligaciones DONE y 100 efectos locales. Cero efectos duplicados en esa muestra. Se probaron la caída después del commit antes de responder, pérdida del trabajo, reserva vencida, reintentos y terminación de procesos en etapas de despacho y consumo.

## Carga independiente

scripts/f07-check.cjs load midió en milisegundos desde fetch hasta consumir la respuesta, incluida la persistencia SQL. Dos instancias inbox, misma red privada, solicitudes a api por nombre interno. Cada serie usó identificadores distintos.

|Serie|Solicitudes|Concurrencia|Mediana|P95|P99|Máximo|Errores|Más de 500 ms|Persistidos|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|Inicial|500|10|6.457|12.575|42.299|55.171|0|0|500|
|Tras recuperación|500|10|5.854|11.709|43.764|64.736|0|0|500|

Tras confirmar 500 filas DONE con efecto se detuvo Redis del laboratorio. Otra solicitud se persistió en 41.292 ms y al recuperar Redis se verificaron 501 finalizadas con efecto. Con PostgreSQL detenido la respuesta fue 503, sin acuse falso. Se recuperó PostgreSQL, se reiniciaron los dos inbox y se ejecutó la segunda serie. La consulta final por prefijo de ensayo encontró 1001 filas DONE unidas a su efecto. No se mezclaron los ensayos de indisponibilidad con los percentiles.

Las mediciones no predicen latencias de Internet ni certifican recepción comercial. R2 sigue abierto para ese receptor.
