# Casos de aceptación F11.1

Todos usan datos de contrato y automationAllowed falso. Los resultados pertenecen al catálogo local, sin envío ni consulta comercial.

| Caso | Entrada | Resultado comprobado |
|---|---|---|
| A | 20 lapiceros de bambú | 1 línea, 20 unidades para grabado |
| B | 20 lapiceros, 10 destapadores y 5 USB | 35 unidades, 30 para grabado y 5 estándar |
| C | Variantes 1 y 7 de la misma publicación | 2 grabadas y 3 estándar |
| D | Posavasos sin regla | unknown, revisión |
| E | Termos con dos reglas incompatibles | ambiguous, revisión |
| F | General estándar y variante 1 grabada | Específica para 1 y general para 7 |
| G | BAMBU-1 repetido | Se respeta la identidad de cada publicación y ámbito |
| H | Cambio de estándar a grabado | Histórica v1 estándar, nueva evaluación v2 grabado |
| I | Orden cancelada | 2 unidades de grabado, sin autorización de envío |
| J | Grabado, desconocidas y ambiguas | 3, 6 y 2 respectivamente, revisión |

Además, dos órdenes del mismo paquete sumaron cuatro líneas y 55 unidades. Dos solicitudes concurrentes con el mismo identificador y órdenes en distinto orden devolvieron el mismo resultado persistido. La prueba no envía mensajes ni fabrica instrucciones individuales.
