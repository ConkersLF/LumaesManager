# F10.2B.2A.1 · Correcciones implementadas

Resumen de correcciones técnicas realizadas exclusivamente dentro del alcance de prepublicación, conservando intactos los bloqueos `PREPARACION`, `market_disabled`, las 18 migraciones de Prisma y las extensiones `f131.sql`/`f132.sql`.

## 1. OAuth entre subdominios y flujo real en navegador (`oauth.cjs`, `server.cjs`, `tunnel.yml`)

- Incorporado `GET /auth/mercadolibre/prepare` (`prepareRequest` / `service.prepare`) en `api.lumaes.store` reutilizando el patrón probado de [operations.ts](file:///D:/Desarrollo/LumaesManager/apps/api/src/market/operations.ts) (`F10.2A.2`).
- Vigencias escalonadas en [oauth.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/oauth.cjs): `PREPARE_TTL_SEC = 30` s (salto automático), `AUTH_TTL_SEC = 300` s (consentimiento humano con posible MFA en Mercado Libre, ampliado acotadamente desde 120 s) y `CONFIRM_TTL_SEC = 120` s (confirmación post-callback en `manager`, validada sin ampliar permisos sobre `flows.expires` vía `updated > now() - interval '120 seconds'`).
- Añadida ruta limpia `GET /integracion/mercadolibre/continue` en [server.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/server.cjs) para re-vincular `__Host-owner` (`SameSite=Strict`) mediante navegación `same-origin`.
- Soporte de parámetro oficial ML `error_description` acotado en `returned()` sin exponerlo en logs ni respuestas HTML.
- En [server.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/server.cjs): `Referrer-Policy: same-origin` en respuestas HTML del panel (`web`), reenvío explícito de `accept` y saneamiento hop-by-hop en `proxy`, respuesta JSON `{ prepareUrl }` con `fetch(..., { redirect: 'error' })` y nonce CSP (`form-action 'self'` intacto), verificación `timingSafeEqual` de CSRF sobre `panel_sessions`, aislamiento multi-sesión (`grantsBySessionHash`) y validación `session_hash` en vista.
- Actualizada regla en [tunnel.yml](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/tunnel.yml): `^/(auth/mercadolibre/(prepare|callback)|webhooks/mercadolibre)$` (validada con `cloudflared ingress validate -> OK`).

## 2. Mediador de egreso y auditoría API ([egress.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/egress.cjs), [ml-integration.ts](file:///D:/Desarrollo/LumaesManager/apps/web/lib/ml-integration.ts))

- Nuevo módulo y servidor mediador independiente [egress.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/egress.cjs) (`createMediator`, `startMediatorProcess`, `createPinnedLookup`, `isPublicIp`, `classifyAndValidate`).
- Permite exclusivamente en modo `AUTORIZACION_PUNTUAL`: `POST https://api.mercadolibre.com/oauth/token` (con `grant_type=authorization_code` único, bloqueando `refresh_token`) y `GET https://api.mercadolibre.com/users/me` sin query string. En `PREPARACION` y `DESHABILITADO` falla cerrado.
- Valida direcciones resueltas contra rangos privados/loopback/CGNAT/metadatos (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `100.64.0.0/10`, `::1`, `fc00::/7`, `fe80::/10`, `::ffff:*`) y rechaza literales IP y redirecciones `3xx`.
- Añadida tabla SQL `api_audit` ([schema.sql](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/schema.sql) y [guard_v2.sql](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/guard_v2.sql)) y contratos tipados `MlApiConsumptionEntry` / `MlApiConsumptionSummary` / `summarizeApiConsumption` en [ml-integration.ts](file:///D:/Desarrollo/LumaesManager/apps/web/lib/ml-integration.ts).

## 3. Receptor, roles SQL, healthcheck mTLS y recuperación

- **Protección contra abuso (`receiver.cjs`, `schema.sql`, `guard_v2.sql`):** ráfaga acotada en memoria `createBurstGuard()` (`MAX_MISSING_ID_PER_MIN = 60`, `MAX_VARIANT_PER_MIN = 120` → `429`), rechazo anticipado por `Content-Length > 8192` (`413` en `server.cjs`), índice parcial `notices_reason_abuse_idx` y sub-límites en `preserve()` (`missing-id`: `< 32 MiB` / `< 20 000`; `variant`: `< 100 MiB` / `< 50 000`, preservando reserva mínima de ~`160 MiB` para eventos canónicos con `_id`).
- **Privilegios SQL (`schema.sql`, `guard.sql`, `guard_v2.sql`):** añadido `browser_hash` a `UPDATE` de `oauth` sobre `flows`, `session_hash` a `SELECT` de `panel` sobre `flows`, secuencia `api_audit_id_seq` bajo `commercial_ddl`, y compatibilidad idempotente con `lumb2aprivate` mediante `KNOWN_V2_GUARDED` en [admin.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/admin.cjs).
- **Healthcheck mTLS ([healthcheck.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/healthcheck.cjs)):** envía `cert` y `key` del servicio en `/__health_probe`.
- **Recuperación integral (`admin.cjs`, `provision.cjs`, `operator.py`):** formato de respaldo `2` con manifiesto `config`, modo `provision.cjs restore` y comando `rehydrate` verificados sobre un juego de volúmenes vacíos completamente independiente.
