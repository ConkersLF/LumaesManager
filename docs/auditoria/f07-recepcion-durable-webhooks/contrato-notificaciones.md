# Contrato sintético de recepción

POST /webhooks/mercadolibre solo en API interna. La dirección futura https://api.lumaes.store/webhooks/mercadolibre no está habilitada. application/json con UTF-8 opcional, hasta 4096 bytes y sin query. Autenticación del laboratorio mediante Bearer efímero independiente de las sesiones y de los tokens OAuth. No se atribuye este mecanismo al proveedor.

Campos obligatorios comunes: application_id numérico 7007, user_id numérico 101, topic y resource exactos, attempts entero entre 1 y 100, sent y received UTC con tres dígitos de milisegundos. La fecha interna de ingreso proviene de la base. Los identificadores de evento opcionales admiten 1 a 80 letras ASCII, números, guion y guion bajo. Se rechazan campos desconocidos. Esta selección deliberadamente limitada no certifica compatibilidad con todas las variantes comerciales.

| topic | Identidad cuando se informa | resource | Particularidad |
|---|---|---|---|
| orders_v2 | _id | /orders/123 | Cambio sobre una orden |
| shipments | _id opcional | /shipments/456 | Hay ejemplos sin ID |
| payments | _id | /collections/789 | No se usa el contrato de Mercado Pago |
| messages | id | Cadena hexadecimal de 32 caracteres sin ruta | actions con un solo elemento created o read |

Las tres rutas admiten un entero positivo de hasta 20 dígitos como texto. No se interpretan URLs ni se consultan recursos. El aviso no acredita pago, envío, cancelación o permiso para contactar compradores.

~~~json
{"_id":"qa-order-1","application_id":7007,"user_id":101,"topic":"orders_v2","resource":"/orders/123","attempts":1,"sent":"2026-12-12T10:00:00.100Z","received":"2026-12-12T10:00:00.000Z"}
~~~

200 vacío tras commit para alta o duplicado identificado. 400 para JSON o esquema inválidos, 403 para origen o autorización rechazados, 413 para exceso, 415 para formato o ruta con consulta, 429 para cuota y 503 si no se confirma. Otros métodos no tienen operación registrada. Fuera del perfil la ruta no se registra y siguen vigentes las guardas generales.
