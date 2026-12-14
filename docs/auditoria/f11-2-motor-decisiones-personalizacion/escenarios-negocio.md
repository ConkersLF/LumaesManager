# Escenarios de aceptación F11.2

| Caso | Comprobación |
|---|---|
| A | 20 lapiceros pagados, preview sin persistencia, un borrador vigente y mismo id al repetir |
| B | 20 lapiceros y 10 destapadores de grabado, 5 USB estándar excluidas del texto |
| C | 5 estándar, NOT_REQUIRED |
| D | Pago pendiente, WAITING_PAYMENT |
| E | Cancelación posterior, STALE previo con texto oculto y nueva decisión CANCELLED |
| F | Configuración ausente, MANUAL_REVIEW |
| G | Dos reglas incompatibles, MANUAL_REVIEW |
| H | Dos órdenes con paquete certificado y una conversación, un borrador |
| I | Paquete parcial, WAITING_DATA |
| J | Conversación sin verificar, WAITING_CONVERSATION |
| K | Contacto saliente verificado y cobertura completa, ALREADY_REQUESTED |
| L | Datos entrantes verificados por línea, cantidad y revisión, ALREADY_PROVIDED |
| M | Respuesta ambigua, MANUAL_REVIEW |
| N | Intento anterior incierto, BLOCKED |
| O | Edición concurrente de regla, evaluación antigua STALE y sin borrador activo |
| P | 100 pares de solicitudes concurrentes, una identidad por compra |
| Q | Cambio de generación, denegación de lectura anterior y conciliación obligatoria |
| R | Plantilla inválida en v2, revisión. Nueva v3 aprobada en el ensayo |
| S | Sin líneas o cantidad, bloqueo de preparación sin imputar unidades |
| T | Compra histórica, MANUAL_REVIEW |

Las pruebas se localizan en apps/api/test/decision.test.ts. Las entradas representan compras ficticias. K y L utilizan evidencia explícita, no registros creados como consecuencia de un supuesto envío. Se mantiene automationAllowed falso. Los escenarios del catálogo A–J se verifican por separado en catalog.test.ts.
