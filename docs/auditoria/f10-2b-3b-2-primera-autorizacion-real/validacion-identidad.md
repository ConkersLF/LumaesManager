# F10.2B.3B.2 · Validación de identidad (Bloque H — No completada por corte previo)

- **Estado:** **NO COMPLETADA** (`me_calls = 0`, `flows.identity_id IS NULL`, `matches = null/false`).
- **Motivo exacto:** Tras recibir `HTTP 200` de `POST /oauth/token`, la validación local `validateOAuthScopes(token.scope)` en [oauth.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/oauth.cjs#L33-L49) rechazó la respuesta con `reason = 'scope_invalid'` antes de ejecutar `GET https://api.mercadolibre.com/users/me`.
- **Evidencia SQL (`READ ONLY`) en `public.flows`:**
  - `status`: `'rejected'`
  - `reason`: `'scope_invalid'`
  - `scope`: `null`
  - `generation`: `1`
  - `has_identity`: `false`
  - `has_tokens`: `false`
- **Aclaración importante:** La única validación positiva de identidad disponible corresponde a la fase previa de Bloque A ([confirmacion-seller-id.md](confirmacion-seller-id.md): `COINCIDE` interno y presencial), no a `GET /users/me` remoto. La verificación remota de identidad queda **pendiente** tras la remediación del incidente.
