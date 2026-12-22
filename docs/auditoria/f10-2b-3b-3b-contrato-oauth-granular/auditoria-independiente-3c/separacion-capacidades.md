# Separación entre permisos externos OAuth y capacidades operativas internas

Se auditó `infrastructure/commercial/egress.cjs` (`L71-192, L298-357, L465-485`), `infrastructure/commercial/guard_v3.sql` (`L16-81`), `infrastructure/commercial/oauth.cjs` (`L304-391`), `infrastructure/commercial/server.cjs` (`L64-110, L204-260, L682-780`) y `infrastructure/commercial/scope-policy.cjs`.

## 1. Garantía verificada: los scopes recibidos no habilitan rutas ni operaciones

1. **Lista cerrada de rutas en `egress.cjs:classifyAndValidate` (`L117-191`):**
   - Solo existen dos operaciones permitidas cuando `stateMode === 'AUTORIZACION_PUNTUAL'`:
     - `POST https://api.mercadolibre.com/oauth/token` exclusivamente con `grant_type=authorization_code` (`6` parámetros exactos, `client_id` e `redirect_uri` validados, PKCE estricto).
     - `GET https://api.mercadolibre.com/users/me` sin query strings y con cabecera `Authorization: Bearer ...` vinculada a `boundTokens` de un solo uso (`egress.cjs:306-316`).
   - En cualquier otro estado (incluido **`PREPARACION`** actual), tanto `POST /oauth/token` como `GET /users/me` lanzan `egress_denied` con `blockReason = 'mode_blocked'` (`'stop_active'` en `DESHABILITADO`).
2. **Doble compuerta SQL (`guard_v3.sql:consume_egress_call`):**
   - `auth_windows.allowed_ops` está restringido por `CHECK (allowed_ops = ARRAY['oauth_exchange','users_me'])`, con presupuesto máximo de `token_calls <= 1` y `me_calls <= 1` por ventana, serializado bajo `pg_advisory_xact_lock(22141)` y `FOR SHARE`/`FOR UPDATE`.
   - Exige `mode = 'AUTORIZACION_PUNTUAL'`, `NOT stopped`, generación vigente, vendedor coincidente y TTL no vencido.
3. **Separación respecto a `write` o prefijos `urn:ml:`:**
   - Aunque `validateOAuthScopes` acepta `'write'` en el conjunto clásico (`offline_access read write`), no existe ninguna ruta de escritura ni consulta comercial en `egress.cjs` ni en `guard_v3.sql`.
   - El análisis de `apps/api/test/oauth-granular-audit-3c.test.ts` (caso 6) verificó explícitamente que permanecen bloqueados en `PREPARACION` (`mode_blocked`) y en `AUTORIZACION_PUNTUAL` (`refresh_blocked` / `route_denied`):
     - `POST /oauth/token` con `grant_type=refresh_token` (`refresh_blocked`).
     - Consultas de ventas (`GET /orders/search`, `GET /orders/{id}`).
     - Consultas de envíos (`GET /shipments/{id}`, `GET /shipments/{id}/orders`).
     - Consultas de productos (`GET /items/{id}`).
     - Lectura y envío de mensajes (`GET`/`POST /messages/packs/{pack}/sellers/{seller}`).
     - Facturación (`/billing/...`), publicidad (`/advertising/...`), pagos (`/payments/...`), publicaciones (`/publications`), feeds perdidos (`/missed_feeds`), metadatos de aplicación (`/applications/{APP_ID}`) y agentes `F13` (`/agents/F13`).

## 2. Observación menor en pruebas históricas (`commercial-environment.test.ts:766`)

En `commercial-environment.test.ts:766` (prueba heredada de `3B.3A`), el test invoca `egress.classifyAndValidate(method, url, { scope: raw }, 'AUTORIZACION_PUNTUAL')`. Se verificó en código que `classifyAndValidate` no lee `opts.scope`; el rechazo se produce invariablemente por lista cerrada de rutas (`route_denied`) y la validación real de `scope` dentro del mediador ocurre tras `HTTP 200` en `createMediator` (`egress.cjs:469-475`, validado de extremo a extremo por primera vez en `oauth-granular-audit-3c.test.ts`).
