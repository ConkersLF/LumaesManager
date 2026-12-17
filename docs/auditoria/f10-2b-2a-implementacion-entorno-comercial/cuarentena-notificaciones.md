# F10.2B.2A · Cuarentena de notificaciones

Implementada en la tabla `notices` y función `preserve(...)` de [schema.sql](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/schema.sql) / [guard_v2.sql](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/guard_v2.sql).

## Campos conservados

- `generation` (generación de la instalación vigente; admite avisos durante autorización inicial o corte `STOP` sin perder entregas).
- `topic` (`orders_v2`, `payments`, `messages`), `resource` (longitud <= 180), `event`, `action`.
- `scope` (`commercial:production` o `commercial:lab`), `reported` (instante `received` del proveedor), `sent`, `attempts`, `first_at`, `last_at`, `duplicates`.
- `status` fijo `'hold'` (`CHECK(status='hold')`) y `reason` (`unverified`, `variant`, `missing-id`).

## Garantías de retención y aislamiento

- **Sin consumidores activos:** ningún worker ni agente F13 lee `notices`.
- **Sin consultas automáticas:** recibir un aviso nunca dispara consultas HTTP hacia Mercado Libre.
- **Límites de abuso y capacidad:** `preserve()` verifica tamaño total de la tabla (`< 268435456` bytes = 256 MiB), longitud de campos y existencia de `generation`, lanzando excepción (`503` HTTP) si se supera la capacidad configurada para evitar llenar el disco en silencio.
- **Variantes legítimas conservadas:** campos adicionales o rutas/acciones no reconocidas dentro de la envolvente segura se preservan en `hold` con `reason = 'variant'` en lugar de descartarse silenciosamente.
