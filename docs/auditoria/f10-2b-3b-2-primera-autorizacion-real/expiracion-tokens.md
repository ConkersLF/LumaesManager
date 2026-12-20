# F10.2B.3B.2 · Registro de expiración de tokens

- **Tokens locales custodiados:** **Ninguno (`held = 0`).**
- **Fecha/hora del intento `POST /oauth/token` (`HTTP 200` remoto):** `2026-12-18T03:03:19.320Z` (`445 ms`).
- **`expires_in` recibido:** No persistido localmente; la respuesta JSON fue rechazada por `validateOAuthScopes(token.scope)` (`reason = 'scope_invalid'`) antes de leer/almacenar expiración o cifrar el sobre en cuarentena.
- **Expiración calculada / custodia:** `N/A` (sin sobre cifrado en `public.flows.tokens`).
- **Renovación automática:** Permanece deshabilitada y bloqueada en `PREPARACION` y en `egress.cjs`.
- **Estado remoto probable en Mercado Libre:** Mercado Libre generó tokens externamente tras devolver `HTTP 200`; debe asumirse autorización activa externa hasta que el propietario revoque `Lumaes Manager` en su cuenta Mercado Libre (ver [custodia-tokens.md](custodia-tokens.md) e [incidencias.md](incidencias.md)).
