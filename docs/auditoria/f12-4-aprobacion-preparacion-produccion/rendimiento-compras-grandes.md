# F12.4 · rendimiento compras grandes

Caso AD de la suite final. Una línea compartida por compra. Tiempo de llamada al dominio con PostgreSQL y recálculo, en milisegundos. La consulta es workStatus y el lote es PREPARE para la línea completa.

| Piezas | Liberar | Consultar | Lote | Bytes de consulta | Δ heap en bytes |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 10,15 | 9,39 | 13,83 | 1122 | -41708728 |
| 20 | 10,21 | 9,31 | 10,59 | 1131 | 4644016 |
| 100 | 10,31 | 9,52 | 10,85 | 1140 | 5320592 |
| 500 | 10,38 | 9,92 | 10,67 | 1140 | 7280912 |
| 1000 | 16,89 | 13,79 | 14,10 | 1149 | -39287272 |
| 10000 | 14,26 | 14,71 | 15,79 | 1158 | 2505712 |

Ambos recibos midieron 173 bytes por operación en todos los tamaños. El delta de heapUsed abarca las tres llamadas y serialización. Los negativos son compatibles con recolección de basura. No representan memoria máxima ni asignación exclusiva. Son muestras individuales de laboratorio, no percentiles de carga sostenida.

Se recorren ordinales en memoria, sin consultas SQL por pieza. Las transiciones se registran por intervalos y los estados previos homogéneos se compactan. Una historia muy fragmentada aumenta el costo del recálculo.

