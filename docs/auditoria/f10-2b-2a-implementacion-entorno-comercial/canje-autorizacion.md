# F10.2B.2A · Canje de autorización

Implementado en `coordinator.finish` de [oauth.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/oauth.cjs) para la futura llamada backend `POST https://api.mercadolibre.com/oauth/token`.

## Controles ejecutados

1. Verifica sesión original (`session_hash`), concesión puntual (`permissions`), generación y ausencia de `STOP`, pasando atómicamente de `returned` a `exchanging`.
2. Descifra `code` y `code_verifier` con la clave `pkce` y AAD de contexto; envía formulario `application/x-www-form-urlencoded` con `grant_type=authorization_code`, `client_id`, `client_secret`, `code`, `code_verifier` y `redirect_uri=https://api.lumaes.store/auth/mercadolibre/callback`.
3. Fija `redirect: 'error'` y `AbortSignal.timeout(3000)`, rechaza respuestas no `200`, redirecciones, `content-type` distinto de JSON y cuerpos >= 32 KB.
4. Parsea identificadores numéricos preservando el lexema textual (`ctx.source`).
5. Valida `access_token`, `refresh_token` (distintos y no vacíos), `token_type === 'bearer'`, `expires_in` (`1..86400`) y presencia de `read` y `offline_access` en `scope`.
6. Si ocurre error de red, timeout, JSON inválido o fallo posterior antes del commit final, transiciona `exchanging -> uncertain`, borra `code` y `verifier`, y **nunca reintenta automáticamente**.
7. Durante F10.2B.2A solo se probó con transporte sintético aislado; cero solicitudes reales enviadas a Mercado Libre.
