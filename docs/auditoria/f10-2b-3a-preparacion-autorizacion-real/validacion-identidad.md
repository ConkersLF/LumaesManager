# Validación de identidad del vendedor (`GET /users/me`)

## 1. Contrato implementado (`oauth.cjs`)

Tras recibir respuesta `200 application/json` de `POST /oauth/token`, `oauth.finish()` parsea el JSON con reviver `c.source` para preservar identificadores numéricos enteros grandes como texto exacto (evitando truncamiento IEEE-754 de valores mayores a `2^53`), y ejecuta `GET https://api.mercadolibre.com/users/me` a través del mediador `egress`:

- Exige que `me.id` cumpla texto numérico positivo `^[1-9]\d{0,19}$`.
- Compara estrictamente `me.id === b.seller` y `token.user_id === b.seller`.
- **No** activa conexión operativa ni consulta ventas tras validar la identidad: el flujo se almacena únicamente en cuarentena (`flows.status = 'held'`, `identity_id = me.id`), `auth_windows` pasa a `'consumed'` y el navegador nunca recibe el `access_token` ni el `refresh_token`.

## 2. Matriz de validación comprobada en `b3asynth`

| Escenario simulado en `GET /users/me` / intercambio | Estado en `flows` | `reason` registrado | Tokens guardados | Reintento automático |
|---|---|---|---|---|
| Vendedor correcto (`9007199254740993123`) | `held` | `NULL` | Cifrados `v2.k1` | N/A (ventana `'consumed'`) |
| Vendedor incorrecto (`8888888888`) | `rejected` | `identity_mismatch` | `NULL` | Prohibido (`window_call_limit`) |
| Identificador ausente (`{"nickname":"TEST"}`) | `rejected` | `identity_missing` | `NULL` | Prohibido |
| Respuesta HTML / JSON inválido | `uncertain` | `uncertain` | `NULL` | Prohibido |
| `POST /oauth/token` devuelve redirección `302` | `uncertain` | `uncertain` | `NULL` | Prohibido (`redirect_denied`) |
| `POST /oauth/token` devuelve JSON malformado | `uncertain` | `uncertain` | `NULL` | Prohibido |
| `/users/me` responde `HTTP 401` | `uncertain` | `uncertain` | `NULL` | Prohibido |
| `/users/me` responde `HTTP 403` | `uncertain` | `uncertain` | `NULL` | Prohibido |
| `/users/me` responde `HTTP 429` | `uncertain` | `uncertain` | `NULL` | Prohibido |
| `/users/me` responde `HTTP 503` | `uncertain` | `uncertain` | `NULL` | Prohibido |
| Timeout (`> 1.5 s` en arnés / `3 s` en mediador) | `uncertain` | `uncertain` | `NULL` | Prohibido (`upstream_timeout`) |

En los 10 escenarios negativos anteriores, `oauth.finish()` borra `code=NULL` y `verifier=NULL`, registra `token_calls = 1` en `auth_windows` y bloquea cualquier segundo intento sobre la misma ventana.
