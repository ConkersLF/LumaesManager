# F10.2B.2A.1 · Seguridad del receptor y protección contra abuso

Auditoría integral de [receiver.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/receiver.cjs), `proxy`/`receiver` en [server.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/server.cjs) y la función PostgreSQL `preserve(...)` en [schema.sql](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/schema.sql).

## Verificaciones confirmadas

- **Envolvente estricta:** validación fatal UTF-8, `Content-Type: application/json`, rechazo anticipado `413` si `Content-Length > 8192` o lectura de stream > 8192 B, objeto plano `<= 24` claves sin claves duplicadas ni inyección anidada, fechas ISO-8601 con validación real de calendario, conversión textual `ctx.source` para enteros largos (`application_id`, `user_id`, `attempts`), ligado exacto de aplicación (`1932960715884204` o `7007` en lab) y vendedor, y lista cerrada de tópicos (`orders_v2`, `payments`, `messages`).
- **Durabilidad sin Redis:** confirmación `HTTP 200` emitida **después** de confirmar commit `REPEATABLE READ`/autocommit en PostgreSQL (`fsync=on`, `synchronous_commit=on`). Con Redis detenido responde `200`; con PostgreSQL detenido responde `503` (permitiendo reintento del proveedor) y reanuda `200` al recuperarse.
- **Estado acumulado verificado en `lumb2aprivate`:** `642` filas conservadas (`status='hold'`), `179` duplicados absorbidos y `7` variantes; latencia HTTPS final P95 `4.961 ms` (y `3.623 ms` en la corrida previa de referencia sin activar consumidores).

## Protección de la cuota de 256 MiB contra inundación sintética

- Dado que los webhooks de Mercado Libre Marketplace **no incluyen firma HMAC `x-signature`** (a diferencia de Mercado Pago) ni lista estática pública fija de IPs garantizada por contrato, `application_id` y `user_id` **no prueban autenticidad criptográfica del emisor**.
- Para evitar que un atacante sature los `268,435,456` bytes (`256 MiB`) de `notices` fabricando peticiones sin `_id` (`local:<random>`) o variantes:
  1. **`receiver.cjs` (`createBurstGuard`):** límite de ventana de 60 s de `MAX_MISSING_ID_PER_MIN = 60` y `MAX_VARIANT_PER_MIN = 120`, devolviendo `HTTP 429` antes de consumir PostgreSQL. Probado: `60` envíos `missing-id` → `200`, envío `#61` → `429`, mientras un aviso canónico con `_id` enviado justo después obtiene `200`.
  2. **Sub-cuotas SQL en `preserve()` + índice parcial `notices_reason_abuse_idx`:** `missing-id` queda limitado a `< 32 MiB` / `< 20 000` filas y `variant` a `< 100 MiB` / `< 50 000` filas (devolviendo `429`), reservando más de `160 MiB` para avisos canónicos con identificador externo.
- **Limitación residual documentada (capa de red/WAF):** ante un ataque masivo con distintos `_id` sintéticos legítimos en formato, el receptor de aplicación no puede diferenciarlos sin consultar a Mercado Libre ni filtrar tráfico en borde. Mitigación recomendada para `F10.2B.2B`: límites por tasa/IP y detección de abuso en Cloudflare WAF sobre `POST /webhooks/mercadolibre` sin usar Challenge interactivo ni bloquear reintentos legítimos de Mercado Libre y **sin inventar rangos IP ni firmas inexistentes**.
