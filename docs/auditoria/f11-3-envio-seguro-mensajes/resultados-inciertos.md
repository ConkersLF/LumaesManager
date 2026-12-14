# Resultado incierto

| Situación | Conducta |
|---|---|
| Caída antes de crear intención | Volver a verificar la decisión y la evidencia al recuperar la notificación |
| Intención confirmada, publicación perdida | Conservar obligación y recuperar exclusivamente antes del primer intento |
| Proceso muerto con SENDING | Al vencer la reserva registrar UNCERTAIN, incluso si el socket nunca llegó a abrirse |
| Timeout, pérdida de respuesta o conexión rota | UNCERTAIN. No inferir rechazo |
| 5xx, redirección, datos inválidos o correlación fallida | UNCERTAIN |
| Respuesta posterior a una reserva vencida | No confirmar contra un propietario obsoleto |
| Corte durante transmisión | Conservar incertidumbre. No asumir que la operación se deshizo |
| HTTP 422 con sobre correspondiente y negativa explícita del fixture | REJECTED sin reenvío |
| Recepción identificada sin confirmación final | ACCEPTED, sólo se permite comprobación de lectura |

La recuperación conserva los registros y la versión. Ningún error de mensajería habilita por sí mismo una segunda transmisión. Un fallo de persistencia puede dejar SENDING hasta que vuelva PostgreSQL. Investigar la auditoría del proveedor y del consumidor antes de cerrar el caso.
