# F10.2B.2A · Receptor comercial de notificaciones

Implementado en [receiver.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/receiver.cjs) y servido por el rol `receiver` en [server.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/server.cjs) exclusivamente en `POST https://api.lumaes.store/webhooks/mercadolibre`.

## Controles de entrada

1. **Proxy y transporte:** exige TLS 1.2+, `Host: api.lumaes.store`, método `POST`, ruta exacta `/webhooks/mercadolibre` (sin query string), `Content-Type` `application/json` (415 en otro tipo) y tamaño <= 8192 bytes (413 si excede).
2. **Envolvente JSON estricta:** UTF-8 fatal, objeto plano con <= 24 claves, rechazo de claves repetidas y de valores anidados no admitidos; conversión textual de números (`ctx.source`).
3. **Ligado de identidad y formato:** `application_id` coincidente con `b.app`, `user_id` coincidente con `b.seller`, `attempts` entero `1..9999`, fechas ISO-8601 válidas (`sent`, `received`) con comprobación de calendario, y tópicos cerrados (`orders_v2`, `payments`, `messages`).

## Autenticación oficial del emisor (Mercado Libre)

De acuerdo con la documentación oficial vigente de notificaciones de Mercado Libre (`developers.mercadolibre.com.mx/productos-recibe-notificaciones`), las notificaciones de Marketplace no incorporan una cabecera HMAC `x-signature` documentada como la de Mercado Pago. Por ello:
- No se inventó ninguna firma no documentada.
- La coincidencia de `application_id` y `user_id` **no acredita autenticidad ni confirma una venta o pago**.
- Todos los avisos aceptados se conservan con `status = 'hold'` y `reason` `unverified`, `variant` o `missing-id` para verificación posterior tras consulta autenticada a la API cuando se autorice una fase posterior.
- En borde futuro (Cloudflare WAF) podrá aplicarse filtrado por rangos IP publicados por Mercado Libre sin depender únicamente de ello.
