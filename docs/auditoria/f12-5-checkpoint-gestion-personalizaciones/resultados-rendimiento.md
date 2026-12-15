# F12.5 · resultados rendimiento

Mediciones del clon en un proceso Vitest privado con PostgreSQL. Milisegundos por operación, un plan compartido por tamaño. Evaluación procede de F123 V y W. Las otras cuatro columnas se midieron en F124 AD instrumentado. Se verificó el número de unidades en cada caso.

| Piezas | Evaluar | Aprobar | Liberar | Consultar | Preparar lote |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 8,22 | 9,30 | 9,09 | 8,60 | 12,29 |
| 20 | 8,15 | 10,14 | 11,01 | 9,34 | 10,43 |
| 100 | 8,88 | 11,50 | 11,15 | 9,96 | 10,96 |
| 500 | 9,88 | 10,52 | 10,11 | 9,56 | 10,19 |
| 1000 | 9,20 | 10,04 | 12,05 | 9,28 | 10,04 |
| 10000 | 12,92 | 15,58 | 15,92 | 15,84 | 19,37 |

| Piezas | JSON evaluación, bytes | JSON estado, bytes | Δ heap evaluación | Δ heap liberación, consulta y lote |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 1171 | 1122 | 1328344 | -41684056 |
| 20 | 1179 | 1131 | 1360336 | 4641896 |
| 100 | 1187 | 1140 | 1510464 | 5321008 |
| 500 | 1187 | 1140 | 2254552 | 7280320 |
| 1000 | 1195 | 1149 | 3184712 | -39228136 |
| 10000 | 1203 | 1158 | 19334000 | 2451280 |

Cada recibo de aprobación, liberación y preparación ocupó 173 bytes. La variación de heapUsed en bytes incluye actividad del proceso y recolección de basura. Un delta negativo no mide liberación atribuible a esa operación. No se estimó el máximo de memoria ni latencia sostenida. No hubo optimización de código funcional.

El historial fragmentado de 100 unidades recibió 50 operaciones individuales alternas. workStatus devolvió 50 preparadas y 50 pendientes en 8,86 ms y 1141 bytes. Es una muestra de 50 eventos de preparación.
