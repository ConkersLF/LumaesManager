# Validación de identidad (`GET /users/me` no ejecutado)

- **Estado:** **NO EJECUTADA (`me_calls = 0`)**.
- **Motivo:** El coordinador OAuth evalúa `validateOAuthScopes(token.scope)` inmediatamente después de `POST /oauth/token` y antes de emitir `GET https://api.mercadolibre.com/users/me` ([oauth.cjs](../../../infrastructure/commercial/oauth.cjs#L319-L343)). Al producirse `scope_unexpected`, la solicitud de identidad fue abortada de manera segura conforme a la política de fail-closed.
- **Estado de la ventana y flujo:**
  - `auth_windows`: `window_id = 4bd17e7d-547a-4d5f-80f5-018b8da43246` · `token_calls = 1` · `me_calls = 0` · `close_reason = 'exchange_scope_unexpected'`.
  - `flows` (intento 2): `identity_id = null` · `matches = null` · `status = 'rejected'` · `reason = 'scope_unexpected'`.
- **Restricciones cumplidas:** No se realizó ninguna consulta externa adicional a `/users/me` ni a recursos comerciales para compensar el rechazo.
