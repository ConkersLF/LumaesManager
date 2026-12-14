# Rendimiento de la ejecución final

Cien compras, dos consumidores competidores por compra. Tiempos en milisegundos obtenidos de las marcas de persistencia de cada etapa. Mediana de los valores centrales y percentiles por rango más próximo. Cada etapa se mide separadamente, por lo que sus percentiles no se suman.

| Intervalo | Mediana | p95 | p99 | Máximo |
|---|---:|---:|---:|---:|
| Recepción durable → proyección | 8 | 12 | 16 | 18 |
| Proyección → clasificación | 9 | 14 | 17 | 29 |
| Clasificación → decisión | 14 | 21 | 27 | 35 |
| Decisión → intención | 12,5 | 19 | 24 | 26 |
| Intención → reserva de despacho | 7 | 11 | 13 | 15 |
| Reserva → SENDING | 23 | 34 | 42 | 45 |
| SENDING → confirmación privada | 7 | 11 | 14 | 27 |
| Recepción → confirmación privada | 81 | 121 | 153 | 170 |

Sin errores en esos cien ciclos. QUEUED marca la reserva SQL y SENDING el armado durable. No son medidas directas del instante de llegada al broker o al socket. La prueba recuperó los tickets de BullMQ y enfrentó directamente dos consumidores al mismo ticket. El recorrido con Worker autónomo se validó por separado en A. El resultado incluye PostgreSQL, Redis, validaciones y HTTPS de loopback. No predice la latencia comercial.

sendSummary ofrece recuentos, antigüedad, última actividad, último error y repeticiones del mismo grupo detectadas al preparar. Ese contador no mide toda carrera de reserva. La información histórica no certifica disponibilidad. Consumer e interlock permanecen unknown fuera de la observación local. Faltan latidos durables por instancia y alertas para una futura operación continua.
