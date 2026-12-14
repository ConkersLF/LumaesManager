# F11.4 · resultados rendimiento

Caso V, 100 observaciones por fila, 0 errores. Milisegundos. Mediana de los dos valores centrales y percentiles por rango ascendente.

| Intervalo | Mediana | p95 | p99 | Máximo |
|---|---:|---:|---:|---:|
| Recepción → proyección |8|13|15|16|
| Proyección → clasificación |8|13|14|20|
| Clasificación → decisión |13|21|23|38|
| Decisión → intención |12|18|22|25|
| Intención → RESERVED |12|18|20|27|
| RESERVED → SENDING |17|25|31|47|
| SENDING → CONFIRMED |7|10|12|21|
| Total individual |77|116|160|165|
| Total F11.3 de referencia |81|121|153|170|

El test mide QUEUED como punto intermedio (7/11/12/12 desde creación y 22/32/40/63 hasta SENDING). Para medir reserva efectiva se agruparon SendAudit y SendIntent por id para órdenes sintéticas 1000–1099, tomando primera marca RESERVED y SENDING. Total de cada compra desde SalesNotice.received hasta auditoría CONFIRMED. QUEUED precede a la publicación y SENDING al socket. Son marcas persistidas. El p99 subió 7 ms en esta muestra privada. No predice tiempos comerciales.
