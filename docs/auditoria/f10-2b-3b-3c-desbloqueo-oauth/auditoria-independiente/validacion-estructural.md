# Auditoría de validación estructural de respuestas OAuth e identidad (Sección 12)

## Validaciones implementadas en `oauth.cjs` y `egress.cjs`

| Campo / Regla | Validación en [`oauth.cjs`](../../../../infrastructure/commercial/oauth.cjs) | Validación en [`egress.cjs`](../../../../infrastructure/commercial/egress.cjs#L467-L475) | Estado y hallazgos |
| :--- | :--- | :--- | :--- |
| **HTTP 200 sin redirección y `application/json`** | `res.status === 200 && !res.redirected` + `^application/json\b` + `< 32768` bytes (`295-297`) | `res.redirected` / `3xx -> redirect_denied`, `< 65536` bytes (`412, 458`) | Correcto. Un HTTP 200 nunca concede custodia por sí mismo (`needs /users/me` + validación DB). |
| **Raíz objeto JSON no-array** | `check(token && typeof token === 'object' && !Array.isArray(token))` (`303`) | `parsedToken && typeof ...` | Rechaza `null`, primitivos y arreglos. |
| **Tokens (`access_token` y `refresh_token`) distintos, `1..4096`, ASCII visible** | `/^[!-~]{1,4096}$/`, `access !== refresh` (`322, 327-329`) | Idéntico cuando `enforceWindowDb` (`472-476`) | Rechaza vacíos, `>4096`, control chars (`\n`), espacios y tokens iguales. |
| **Tipo `bearer`** | `token.token_type?.toLowerCase() === 'bearer'` (`330`) | Idéntico (`471`) | Acepta `'Bearer'` / `'bearer'`; rechaza `'mac'` o ausente. |
| **`expires_in` entero `1..86400`** | `Number.isSafeInteger` + `> 0 && <= 86400` (`331-333`) | Idéntico (`474`) | Rechaza `0`, negativos, flotantes, strings `'3600'`, `> 86400`. |
| **Vigencia antes y después de `/users/me`** | `requestStart + token.expires_in * 1000`; verifica `Date.now() < expires` en `338` y `340` | En memoria `boundTokens` descuenta `elapsed` hasta máx `60000` ms (`480`) | Coherente; evita guardar credenciales ya expiradas en vuelo. |
| **Precisión numérica `> Number.MAX_SAFE_INTEGER` en `user_id` e `id`** | Reviver JSON preserva `context.source` cuando `typeof v === 'number'` (`298`) y exige `/^[1-9]\d{0,19}$/` (`336, 341`) | Reviver preserva `user_id` (`467-468`) y valida `=== expectedSeller` (`470`) | Probado con `9007199254740993123` sin comillas en JSON real y sintético; rechaza `9e18` y floats `123.0`. |
| **Defecto `oauth.cjs:336` al rechazar `user_id` / `expires_in`** | `check(token.user_id === b.seller)` en `336` **lanza excepción hacia `'uncertain'` sin guardar `diagnostic`** (`HALLAZGO-03`). | `egress` no vincula el token si `user_id !== expectedSeller` (`470`). | Línea `348` (`token.user_id !== b.seller -> identity_mismatch`) queda **inalcanzable**; marca `'uncertain'` en lugar de `'rejected'`/`'identity_mismatch'`. |
| **Claves JSON duplicadas** | **Sin verificación** (`JSON.parse` aplica *last-key-wins*) | **Sin verificación** (`JSON.parse` aplica *last-key-wins*) | **Defecto [`HALLAZGO-04`](hallazgos-seguridad.md):** a diferencia de [`receiver.cjs:30`](../../../../infrastructure/commercial/receiver.cjs#L30), respuestas con doble `"scope"` o doble `"user_id"` aceptan silenciosamente la segunda ocurrencia. |

## Conclusión de validación estructural

Las protecciones contra redirecciones, tipos inválidos, `expires_in` fuera de rango, ausencia de `refresh_token`, pérdida de precisión > 53 bits e inferencia indebida de `offline_access` por presencia de `refresh_token` funcionan correctamente; quedan como hallazgos acotados `HALLAZGO-03` (`uncertain` temprano en `oauth.cjs:336`) y `HALLAZGO-04` (ausencia de bloqueo a claves JSON duplicadas).
