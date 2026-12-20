# Flujo OAuth 2.0 + PKCE en modo comercial real (`lab=false`)

## 1. Secuencia completa end-to-end (14 pasos)

1. **Sesión `OWNER` en `https://manager.lumaes.store`:** autenticación contra `scrypt` + emisión de cookie host-only `__Host-owner` (`Secure`, `HttpOnly`, `SameSite=Strict`, `Max-Age=900`) registrada en `panel_sessions`.
2. **Ventana puntual abierta (`OpenAuthWindow`):** existe `auth_windows` en estado `'active'` sin expirar y `installation.mode = 'AUTORIZACION_PUNTUAL'`; `web` renderiza `#btn-start` con `fetch` protegido por CSP `nonce` y token `csrf` por sesión.
3. **Generación `state`, `nonce` y `verifier` (`POST /integracion/mercadolibre/start`):** `api` inserta en Redis (`prepare:<hash(state)>`, TTL `30 s`), sella `verifier` (32 bytes Base64URL, RFC 7636 S256) con llave `pkce` + `AAD` (`AAD = id|seller|app|lab|callback|generation + key`) en `flows(status='pending')` y vincula `permissions(ticket)` de un solo uso.
4. **Preparación entre subdominios (`GET https://api.lumaes.store/auth/mercadolibre/prepare?state=...`):** valida una sola vez `prepare:<hash(state)>` en Redis (`get` + `del`), guarda `flow:<hash(state)>` (`300 s`), genera cookie host-only `__Host-flow` en `api.lumaes.store` (`Secure`, `HttpOnly`, `SameSite=Lax`, `Max-Age=300`) y responde `303` hacia:
   `https://auth.mercadolibre.com.mx/authorization?response_type=code&client_id=1932960715884204&redirect_uri=https%3A%2F%2Fapi.lumaes.store%2Fauth%2Fmercadolibre%2Fcallback&state=...&code_challenge=...&code_challenge_method=S256`
   *(cuando `lab=false`, `oauth.cjs` ignora cualquier `options.authUrl` y bloquea redirecciones fuera de Mercado Libre)*.
5. **Consentimiento humano + MFA** en Mercado Libre México (compatible con Cloudflare Access Bypass en `/auth/mercadolibre/prepare` y `/callback`).
6. **Callback (`GET https://api.lumaes.store/auth/mercadolibre/callback`):** exige cookie `__Host-flow` única del host `api`, valida parámetro único `state` + `code` (o `error` + opcional `error_description`), consume `flow:<key>` en Redis, actualiza `flows` con `code` cifrado (`status='returned'` o `'rejected'`), expira `__Host-flow` (`Max-Age=0`) y redirige `303` a la URL limpia `https://manager.lumaes.store/integracion/mercadolibre/continue` **sin** `code`, `state` ni secretos en la URL.
7. **Confirmación bajo sesión original (`POST /integracion/mercadolibre/confirm`):** reingresa con `__Host-owner` por enlace `same-origin`, valida `sameSession`, `csrf` y ventana de `120 s` (`updated > now() - interval '120 seconds'`), y transiciona atómicamente `returned -> exchanging`.
8. **Canje y validación vía `egress` (`oauth_exchange` + `users_me`):** `api -> egress (mTLS) -> https://api.mercadolibre.com/oauth/token` + `GET /users/me`, verifica coincidencia exacta de texto de `user_id` e `id` contra `b.seller`, cifra `{ access, refresh, expires }` con `AES-256-GCM` (`v2.k1`) en `flows(status='held')`, borra `code` y `verifier`, marca `auth_windows.status='consumed'` y queda listo para `CloseAuthWindow`.

## 2. Separación estricta de cookies y subdominios

- Ninguna cookie utiliza `Domain=.lumaes.store`.
- `__Host-owner` vive exclusivamente en `manager.lumaes.store` (`SameSite=Strict`).
- `__Host-flow` vive exclusivamente en `api.lumaes.store` (`SameSite=Lax`) y se destruye inmediatamente al concluir `/callback`.
