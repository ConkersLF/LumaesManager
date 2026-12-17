# F10.2B.2A · Deduplicación y confirmación durable

Implementada en `receive()` de [receiver.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/receiver.cjs) y `preserve()` en PostgreSQL.

## Política de confirmación

1. **HTTP 200 exclusivo tras commit:** la respuesta `200` se emite únicamente después de que `SELECT preserve(...)` confirma la inserción o actualización (`ON CONFLICT DO UPDATE`) en PostgreSQL con `fsync=on` y `synchronous_commit=on`.
2. **Independencia de Redis:** `receiver` no establece conexión con Redis; una caída total de Redis mantuvo respuestas `200` (`outage redis OK`).
3. **Fallo seguro ante caída de BD:** si PostgreSQL está detenido o no responde, `receiver` devuelve HTTP `503` (`outage offline OK`) y vuelve a `200` al recuperarse (`outage resume OK`).
4. **Clave de deduplicación:** `PRIMARY KEY(generation, topic, resource, event, action)`:
   - Eventos con `id`/`_id` reconocido usan `src:<id>` (distintos eventos del mismo recurso o distinta acción `created`/`read` se conservan por separado; las repeticiones incrementan `duplicates` y actualizan `last_at` y `attempts`).
   - Variantes con `id`/`_id` usan `var:<id>` para deduplicar reintentos de la misma variante sin colisionar con `src:<id>`.
   - Avisos sin identificador asignan `local:<random>` (`missing-id`) para evitar perder cambios reales cuando no existe clave externa estable, requiriendo reconciliación futura vía `missed_feeds`.
5. **Plazo del proveedor:** la documentación oficial de Mercado Libre exige respuesta dentro de **500 ms**; los reintentos del proveedor son limitados y no garantizan recuperación indefinida si persiste indisponibilidad.
