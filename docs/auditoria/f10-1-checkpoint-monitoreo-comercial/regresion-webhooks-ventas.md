# Recepción y proyección

## F07 · receptor sintético

100 eventos únicos, 200 reentregas duplicadas, 100 obligaciones y 100 efectos. Carga HTTP separada con dos réplicas y concurrencia diez. Tiempos en milisegundos por solicitud individual.

|Serie|n|mín|p50|p95|p99|máx|errores|persistidos|>500 ms|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|Inicial|500|3.219|6.359|9.642|35.724|46.136|0|500|0|
|Tras reinicio|500|2.708|4.413|7.917|35.982|50.636|0|500|0|

Entre series se persistió una solicitud adicional con Redis detenido en 35.636 ms. Con PostgreSQL detenido se obtuvo 503. Recuentos acumulados de DONE unidos a efecto en la prueba de carga de 500, 501 y 1,001. R2 permanece abierto para producción. Faltan origen, extremo público, carga externa, latencia de red y disponibilidad sostenida.

## F09 · ciclos de ventas

400 entregas, 300 eventos únicos y 100 duplicados. 300 obligaciones DONE y 200 efectos de proyección, cero efectos duplicados y cero regresiones. Ningún REVIEW en esa serie. La suite separada cubre varias líneas, cantidades mayores que uno, variantes, paquetes multiorden, envíos, pagos, cancelaciones, respuestas antiguas, sincronización paginada, cursores, conciliación y recuperación de avisos perdidos. REVIEW y FAILED se conservan para intervención. Una obligación terminada no exige un cambio en una proyección ya vigente.

## F10 · recepción de contrato privado

El runner desde la imagen rechazó el origen no autorizado y el vendedor incorrecto. En --outages, sin Redis se confirmó 200 después de persistir en SQL. Se simuló pérdida de dos trabajos en la cola desechable y se recuperaron dos efectos mediante vencimiento provocado. Sin PostgreSQL respondió 503 y tras recuperación 200. No se intervino el proyecto del ensayo prolongado.

Dos SIGKILL reales en procesos hijos tras reserva y tras commit. Se adelantó explícitamente el vencimiento para reclamar la primera reserva y se rechazó el segundo tratamiento ya confirmado. Otra sonda sin adelantar el reloj recuperó la obligación con efecto en 30,190 ms. Con 200 trabajos sintéticos en espera se detuvo el despacho y se conservó la obligación. Estas pruebas comprueban idempotencia local en las condiciones descritas. No acreditan entrega única distribuida.
