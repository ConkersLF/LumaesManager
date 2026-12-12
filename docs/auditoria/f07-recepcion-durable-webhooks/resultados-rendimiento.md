# Latencia de recepción

Cliente Node en el contenedor de prueba de API. Reloj monotónico desde antes de fetch hasta consumir toda la respuesta HTTP por el nombre de servicio api:3001, incluida la transacción. Preparación del JSON fuera del intervalo. Carga sintética de órdenes distintas en identidad sobre el mismo recurso, dos réplicas inbox activas y sin tráfico comercial. La segunda serie siguió al restablecimiento de Redis y PostgreSQL. No se combinaron las distribuciones.

| Indicador | Primera serie | Serie final |
|---|---:|---:|
| Solicitudes | 500 | 500 |
| Concurrencia | 10 | 10 |
| Mínima (ms) | 4,408 | 3,114 |
| Mediana (ms) | 8,766 | 7,013 |
| p95 (ms) | 14,245 | 12,871 |
| p99 (ms) | 75,374 | 65,242 |
| Máxima (ms) | 103,130 | 89,593 |
| Mayores de 500 ms | 0 | 0 |
| Errores | 0 % | 0 % |
| Eventos persistidos | 500 | 500 |

Percentiles de rango más próximo y mediana central. Registro individual de excesos vacío en ambas series. El script devuelve índice, milisegundos y estado de cada exceso cuando ocurre. Se alcanzó el objetivo interno p99 inferior a 500 ms. El primer POST con Redis detenido tardó 63,810 ms y el segundo 81,187 ms. El total independiente de lumaf07e alcanzó 1002 obligaciones y 1002 efectos, incluidas esas dos pruebas. El intento con PostgreSQL detenido devolvió 503 y queda fuera de la tasa de carga.

Medición interna sin Internet, TLS, proxy ni distancia geográfica. No certifica un SLA externo ni una capacidad sostenida. Repetir con red representativa y alertas de cola antes de publicar.
