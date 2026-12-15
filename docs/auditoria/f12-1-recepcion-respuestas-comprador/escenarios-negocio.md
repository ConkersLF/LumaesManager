# F12.1 · escenarios negocio

Datos de prueba generados mediante Sales, Market con Controlled, catálogo, flujo privado y ReplyFlow. Se reutilizan las publicaciones MLM101, 102, 103, 104, 105, 106 y 108 para lapiceros de bambú y aluminio, destapadores, USB, posavasos, termos y cajas. Las cantidades y ejemplos son sintéticos. La prueba mixta ejercita recepción, sin certificar la conciliación de importes de la compra.

| Caso | Evidencia |
|---|---|
| A | Solicitud e intención previas identificadas mediante compra y conversación |
| B | Venta mixta anterior al envío, sin exigencia de intención, decisión a revisión |
| C | Redelivery conserva notice. Acción read rechazada |
| D | Texto idéntico con identidades distintas conserva dos registros |
| E | 100 pares concurrentes sin duplicados canónicos |
| F | Fecha anterior y contenido contradictorio conservan el original y sobre alternativo |
| G | Dos órdenes del paquete se verifican juntas |
| H | Membresía incompleta deriva en revisión sin atribuir órdenes |
| I | Dos evaluaciones candidatas generan AMBIGUOUS |
| J | Sin venta, UNMATCHED |
| K | Vendedor distinto rechazado |
| L | Cancelación posterior bloquea y conserva mensaje |
| M | Información parcial nunca declara cobertura |
| N | Corrección y entregas anteriores independientes |
| O | Referencia de logotipo saneada, sin descarga |
| P | Fallo de conexión Redis, reserva recuperada, trabajo perdido y Worker real |
| Q | PostgreSQL inaccesible no confirma |
| R | Nueva generación exige lectura y reutiliza identidad sin heredar órdenes |
| S | Revocación impide consulta |
| T | Respuesta antes del armado impide transmitir |

R y S se verifican dentro del caso previo de cambio de generación y revocación de F11.3. Los 20 escenarios son cobertura funcional, no 20 ejecuciones independientes adicionales.
