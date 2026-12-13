# Ensayo privado continuo · 13 de diciembre de 2026

## Diseño

Proyecto lumaf101b. Inicio 07:57:44.617 de Ciudad de México. Sonda externa de lectura del artefacto con sesión F04 nueva, par de entregas HTTPS secuenciales del mismo aviso sintético por iteración y pausa de un segundo. Origen privado autenticado y proveedor ficticio. Sin adelantar reloj ni cambiar frecuencia de las políticas. Servicios en un proceso Node con comprobación de renew cada 30 s, dispatch y consume cada segundo, sync cada tres minutos, reconcile cada hora y missed cada quince minutos. Se intentan también al arrancar. Al cierre se da margen de drenaje y se consulta el estado de SQL y el diagnóstico.

Los turnos compiten por un bloqueo transaccional de ámbito. Una tarea puede terminar sin error y sin avanzar el cursor si otra ya obtuvo el bloqueo o todavía no vence la ventana. Por ello se contrastan el estado de servicio y los cursores con solicitudes efectivas. El contador de /orders/search incluye conciliación y excluye /missed_feeds.

## Controles independientes en A

- scripts/monitor.cjs del artefacto sin modificar. 100 pares de sincronización concurrente, un avance por par. Pasaron también reconcile y missed. 102 búsquedas acumuladas, cuatro modos de cursor y una renovación. La ventana corta de 60.310 s produjo 59 pares y cero errores. Se contabilizaron 60 DONE y 60 efectos incluyendo el caso anterior de recuperación. Latencia por par p50 18.485 ms, p95 30.268 ms y máximo 43.535 ms. RSS máximo de Node 279.64 MiB, CPU 4.30 % y hasta siete conexiones.
- Una sonda independiente arrancó y detuvo por separado cada uno de los seis nombres, verificando salud y retirada del registro. Con tiempo de programación desplazado 3,700 s avanzaron sync, reconcile y missed una vez cada uno. Una segunda llamada idéntica por tarea no avanzó. Se probó shutdown con cierre de Worker y Queue. Esta comprobación no suma duración real.
- Las pruebas de pérdida, contrapresión y recuperación se detallan en regresion-webhooks-ventas.md. El ensayo prolongado no se interrumpió para provocarlas.

## Medición

El proceso observado es el Node de la sonda con los seis servicios, Gateway y proveedor de contrato. CPU de proceso calculada con tiempo de usuario más sistema sobre tiempo transcurrido, respecto de un núcleo. RSS y sesiones en pg_stat_activity de la base se muestrearon por iteración. docker stats se consultó con una pausa de 48 s entre capturas. El total es el máximo de las sumas de cada captura completa. CPU y memoria pueden alcanzar máximos en instantes distintos. La memoria de contenedor tiene contabilidad distinta del RSS. Los máximos observados no descartan picos intermedios ni prueban servicio 24/7.

## Resultado de B

901.085 segundos reales. 1,758 recepciones, 879 únicas y 879 duplicadas. 879 lecturas, 879 DONE, cero pendientes, 879 efectos, cero efectos duplicados y cero errores. Sin reinicios observados. Las seis tareas terminaron con salud positiva. Cero renovaciones efectivas durante la ventana porque la credencial seguía vigente. Tres búsquedas, correspondientes a una conciliación, una sincronización inicial y una incremental. Un cursor de recuperación de avisos completado al minuto quince. Los cuatro cursores terminaron completos sin error SQL registrado.

**Alerta gap en missed.** El cursor abarca exactamente dos días. La primera ventana se calcula al programar y se compara después con el límite móvil de 48 horas en sales.ts. El tiempo transcurrido hasta esa comparación basta para activar la alerta. El proveedor devolvió la página sintética vacía. Se comprobó el avance, el diagnóstico y la contabilidad completa del lote inyectado. No se puede certificar cobertura histórica íntegra. Conservar la alerta para revisión y conciliación. Los otros tres cursores no marcaron hueco.

|Latencia ms|p50|p95|p99|Máxima|
|---|---:|---:|---:|---:|
|Solicitud individual|7.729|45.657|47.761|78.342|
|Par secuencial|15.862|54.804|63.136|126.434|

RSS máximo 268.86 MiB, CPU media 3.01 % del proceso Node y máximo de seis conexiones PostgreSQL observadas.

|Contenedor lumaf101b|Muestras|CPU máxima %|Memoria máxima MiB|
|---|---:|---:|---:|
|api|18|12.20|121.40|
|continuous|18|11.58|224.30|
|oauthfake|18|0.01|16.30|
|postgres|18|5.68|62.56|
|redis|18|4.87|7.28|
|web|18|13.77|130.60|
|wiremock|18|4.92|151.90|
|worker|18|7.05|49.14|
|Total simultáneo|18|33.95|714.14|
