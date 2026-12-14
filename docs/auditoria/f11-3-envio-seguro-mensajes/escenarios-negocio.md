# Escenarios A–X

| Caso | Evidencia privada |
|---|---|
| A | Veinte lapiceros, Worker real BullMQ y una confirmación ficticia |
| B | El borrador incluye grabados y excluye las memorias estándar |
| C | Venta estándar, NOT_REQUIRED |
| D | Pendiente de pago, WAITING_PAYMENT |
| E | Nueva revisión pagada, una confirmación |
| F | Cancelada antes de decidir, CANCELLED |
| G | Cancelada después del borrador, intención cancelada |
| H | Reentrega del evento A, mismo id y sin otra recepción |
| I | Dos órdenes del mismo pack, una recepción |
| J | Primera composición parcial, WAITING_DATA |
| K | Identidad no verificada, espera sin contacto |
| L | Solicitud previa verificada, ALREADY_REQUESTED |
| M | Datos completos verificados, ALREADY_PROVIDED |
| N | Respuesta incierta del comprador, MANUAL_REVIEW |
| O | Aceptación y pérdida de respuesta, incertidumbre y conciliación de lectura |
| P | Consumidor terminado después de la transmisión, recuperación sin duplicación |
| Q | Nueva generación aislada y sesión revocada |
| R | Revisión de regla posterior, STALE |
| S | Trabajo perdido, conservación en SQL y sustitución segura de ticket |
| T | Almacén SQL inaccesible, ninguna transmisión |
| U | Corte antes y durante la transmisión |
| V | Dos consumidores por ticket durante cien ciclos |
| W | Longitud autorizada insuficiente, revisión |
| X | Venta anterior al inicio, espera sin contacto |

Los casos combinados comparten algunas pruebas. Los 24 escenarios están cubiertos dentro del archivo de 30 pruebas. Los fallos deliberados son resultados esperados. También se ensayaron redirección, rechazo, demora, 5xx, respuesta inválida, cambio de evidencia, cancelación concurrente y respuesta posterior al vencimiento de reserva.
