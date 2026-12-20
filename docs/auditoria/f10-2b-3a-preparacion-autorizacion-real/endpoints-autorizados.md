# Endpoints externos autorizados y bloqueados (primera autorización OAuth)

Conforme a la configuración aprobada de Lumaes Manager (App ID `1932960715884204`, Redirect URI `https://api.lumaes.store/auth/mercadolibre/callback`) y a la documentación oficial de Mercado Libre México, durante la futura ventana `AUTORIZACION_PUNTUAL` (`F10.2B.3B`) se permiten exclusivamente **dos operaciones** sobre `https://api.mercadolibre.com`.

## 1. Catálogo permitido en `egress.cjs` y `guard_v3.sql`

| Operación interna | Método y ruta exacta | Parámetros / Cabeceras exigidos | Cuota máxima por ventana `auth_windows` | Finalidad |
|---|---|---|---|---|
| `oauth_exchange` | `POST https://api.mercadolibre.com/oauth/token` | `content-type: application/x-www-form-urlencoded`, `accept: application/json`; formulario único con llaves permitidas `grant_type=authorization_code`, `client_id`, `client_secret`, `code`, `code_verifier`, `redirect_uri` (sin duplicados ni campos extra) | **`1` invocación** (`token_calls <= 1`) | Canje único del `code` OAuth + PKCE S256 |
| `users_me` | `GET https://api.mercadolibre.com/users/me` | `accept: application/json`, `authorization: Bearer <access_token>` validado; **prohibida** cualquier query string | **`1` invocación** (`me_calls <= 1` y requiere `token_calls = 1`) | Validar que `me.id` corresponda al `seller` esperado |

## 2. Contrato oficial verificado de Mercado Libre México

- **Autorización web (navegador):** `GET https://auth.mercadolibre.com.mx/authorization?response_type=code&client_id=1932960715884204&redirect_uri=https%3A%2F%2Fapi.lumaes.store%2Fauth%2Fmercadolibre%2Fcallback&code_challenge=<S256>&code_challenge_method=S256&state=<STATE>`. `code_verifier` cumple RFC 7636 (43 caracteres Base64URL `[A-Za-z0-9-_]`) con método `S256`.
- **Canje de código:** Mercado Libre requiere `client_secret` junto con `code_verifier` en aplicaciones confidenciales con PKCE habilitado; responde `application/json` con `access_token`, `refresh_token`, `token_type` (`bearer`/`Bearer`), `expires_in` (`<= 86400`, típicamente `21600` s = 6 h), `scope` y `user_id`.
- **Identidad:** `GET https://api.mercadolibre.com/users/me` con `Authorization: Bearer <access_token>` devuelve `id` numérico entero positivo preservado como texto exacto mediante reviver `context.source` sin pérdida de precisión > `2^53`.

## 3. Endpoints y operaciones bloqueados explícitamente (`403 egress_denied`)

- `POST /oauth/token` con `grant_type=refresh_token` (`blockReason='refresh_blocked'`).
- `GET /orders/search`, `GET /orders/{id}`, `GET /items/{id}`, `GET /shipments/{id}`, `GET /shipments/{id}/orders`, recursos `/messages/*`, `/missed_feeds`, facturación, pagos y cualquier escritura comercial (`route_denied`).
- Cualquier query string (`query_denied`), redirección (`redirect_denied`), host ajeno (`host_denied`) o literal IP (`ip_literal_denied`).
