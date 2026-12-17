# F12.6.1 · regresion recuperacion visual

Playwright en Edge interceptó la aprobación de 86006 con 409 y la operación de grabado en 86009 con 503. Retuvo las recargas 2.2 s y devolvió 503. Se comprobó la etiqueta de última información sin confirmar, ausencia del panel de acciones y ausencia del indicador de estado fresco. Se observó carga y error de recarga para 409, y el identificador de la operación incierta para 503. Tras retirar la intercepción y consultar manualmente reapareció el estado fresco.

El conflicto se resuelve comparando con el servidor. El cliente mantiene la solicitud incierta en memoria sin persistirla en los informes. Se comprobó el bloqueo con gate cerrado y la pérdida de sesión. Las respuestas interceptadas prueban presentación. Los conflictos reales y replays se ejercitaron por BFF y suite privada.

