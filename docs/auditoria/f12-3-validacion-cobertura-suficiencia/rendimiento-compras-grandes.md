# F12.3 · rendimiento compras grandes

Muestras individuales de la ejecución final de Vitest con PostgreSQL privado, una línea por venta y frase compartida. Se cronometró assessmentPreview con performance.now y se midió la diferencia de process.memoryUsage().heapUsed antes y después. bytes mide el JSON de respuesta, sin cabeceras.

| Piezas | ms | Δ heap en bytes | JSON en bytes |
| ---: | ---: | ---: | ---: |
| 1 | 8,07 | 1281048 | 1171 |
| 20 | 8,26 | 1313440 | 1179 |
| 100 | 8,22 | 1464200 | 1187 |
| 500 | 9,18 | 2207776 | 1187 |
| 1000 | 9,22 | 3144744 | 1195 |
| 10000 | 21,86 | -43565664 | 1203 |

Los seis casos conservaron cantidades exactas y completaron todos los ordinales. El delta negativo refleja memoria neta del proceso, compatible con una recolección de basura durante la prueba. En la ejecución preliminar de 10000 piezas el delta fue +19288736 bytes. Ninguna muestra mide consumo máximo o memoria exclusiva de la operación. No constituyen una garantía de producción.

Las lecturas se realizan por compra y evidencia, sin SQL por ordinal. Para cada plan se indexan las unidades y se avanza por los grupos una vez. Los detalles se emiten solo en la página solicitada, como máximo 50. La evaluación recalcula incluso al paginar. Medir por separado órdenes con muchas líneas y adjuntos antes de desplegar.

