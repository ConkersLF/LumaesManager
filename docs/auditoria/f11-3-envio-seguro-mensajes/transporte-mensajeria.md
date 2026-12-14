# Transporte privado tipado

PrivateChannel reutiliza guard y transportPolicy de F08/F10. Sólo testing, simulación local, ML_MODE deshabilitado, sin lectura o escritura remota. Socket fijado al loopback del contenedor con SNI provider.contract.test, TLS 1.2 mínimo, CA privada y verificación de nombre. No hay argumento de URL, resolución DNS configurable, credencial comercial ni proxy genérico.

| Contrato interno | Uso |
|---|---|
| POST /private/engraving | Una operación con id, propósito, conversación, receptor ficticio, fecha, huella y texto previamente comprobado |
| GET /private/receipts/{id} | Lectura de evidencia de aceptación. Sin texto de conversación |

Valida formato de la identidad de prueba, longitud y huella de contenido. Plazo predeterminado 1500 ms, de 100 a 3000 ms, y señal de cancelación. Sin seguimiento de redirecciones, sin respuestas comprimidas, cabeceras acotadas y cuerpo JSON de hasta 4096 caracteres. No comparte reintentos GET con POST. Las respuestas deben corresponder íntegramente al sobre de la solicitud. Un código HTTP por sí solo no basta.

El proveedor privado de apps/api/test/send-provider.ts genera material efímero y escucha sólo en 127.0.0.1 con puerto asignado por el sistema. Registra sobres sin el cuerpo del mensaje, confirma, rechaza, interrumpe, demora, responde de forma inválida o pierde la respuesta tras aceptar. Sus recibos no acreditan capacidades externas. No existe URL comercial seleccionable.
