# F12.5 · concurrencia idempotencia

La misma ejecución completa incluye cuatro ensayos de 100 ciclos cada uno. F121 E conservó 100 mensajes originales tras 200 avisos. F122 Q persistió 100 revisiones ante 200 intentos con 100 conflictos esperados. F123 U obtuvo 50 registros y 50 conflictos frente a 100 ediciones. Las 50 evaluaciones quedaron obsoletas. Ninguna se observó vigente indebidamente.

## F124 producción

| Carrera | Ciclos | Confirmadas | Conflictos | Recibos repetidos |
| --- | ---: | ---: | ---: | ---: |
| Aprobación y corrección | 15 | 23 | 7 | 0 |
| Liberación y cancelación | 15 | 15 | 15 | 0 |
| Inicio y corrección | 14 | 21 | 7 | 0 |
| Acciones sobre una unidad | 14 | 14 | 14 | 0 |
| Lotes equivalentes | 14 | 14 | 0 | 14 |
| Incidencia y verificación | 14 | 14 | 14 | 0 |
| Reposición y cierre | 14 | 14 | 14 | 0 |
| Total | 100 | 115 | 71 | 14 |

De 200 solicitudes, los 115 cambios incluyen las cancelaciones y ediciones sintéticas. Se observaron 22 aprobaciones obsoletas. El reparto varía frente a F12.4 según qué transacción consiga el bloqueo primero. No se observaron aprobaciones incorrectamente vigentes, pérdidas, intentos duplicados, cierres indebidos ni errores inesperados. Se cotejó la suma de estados, versión esperada y vigencia.

El diario requiere ámbito, actor, request, digest del comando y huella. Cambiar el cuerpo bajo el mismo request causa conflicto. replay verdadero acredita el recibo anterior y exige volver a consultar vigencia. La contención se ejercitó con dos solicitudes de una misma identidad, no operadores independientes. No se infieren garantías universales.

