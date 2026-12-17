# F13.2 · rendimiento

Carga con 100 ventas únicas, 200 entregas y dos consumidores competidores por ciclo. Se excluyó la operación inicial de calentamiento. Percentiles por rango superior y tiempos en milisegundos.

|Etapa|Muestras|Mediana|P95|P99|Máximo|
|---|---:|---:|---:|---:|---:|
|Persistencia|200|13.64|25.99|35.51|53.20|
|Despacho|100|14.76|26.91|40.10|56.79|
|En cola|100|6.00|11.00|15.00|21.00|
|Lectura privada|100|8.78|15.91|21.13|28.07|
|Proyección|100|10.91|20.71|26.05|26.53|
|Total|100|65.00|122.00|159.00|202.00|

Desde el comienzo de la primera recepción hasta la última confirmación pasaron 26.58 s, equivalentes a 3.76 trabajos por segundo con la pausa deliberada de 180 ms entre ciclos. No es un ensayo de saturación. La persistencia incluye verificación y consulta posterior. La espera se obtiene de marcas BullMQ. La lectura engloba contexto, validación y HTTPS sintético. La proyección incluye la transacción y sus comprobaciones. El total se mide desde received hasta confirmar internamente, sin esperar el acuse de Redis. Las medianas de etapas no son sumables.

El proveedor normal no añadió una espera artificial. El modo de interrupción demoró la respuesta 1050 ms. Dos recuperaciones observadas tardaron 42.364 y 39.820 s desde recepción, incluyendo vencimiento y actuación del laboratorio. Se excluyeron de la tabla. No se extrapolan tiempos a Mercado Libre ni a otros equipos.

