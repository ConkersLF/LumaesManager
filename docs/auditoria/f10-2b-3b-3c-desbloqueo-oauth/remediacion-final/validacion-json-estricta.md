# Validación estricta de respuestas JSON y rechazo de claves duplicadas (`HALLAZGO-04`)

## 1. Exposición previa

`egress.cjs` y `oauth.cjs` utilizaban `JSON.parse(..., reviver)` estándar de V8, el cual sobrescribe silenciosamente claves JSON repetidas conservando únicamente la última aparición (a diferencia de `receiver.cjs`). Tampoco impedía claves colisionantes expresadas mediante escapes Unicode (como `"\u0073cope"` frente a `"scope"`).

## 2. Implementación de `common.cjs:parseStrictJson`

Se incorporó un analizador RFC 8259 por descenso recursivo en [`infrastructure/commercial/common.cjs`](../../../../infrastructure/commercial/common.cjs) (`parseStrictJson(rawText, preserveIntKeys = [])`) sin depender de expresiones regulares vulnerables a literales escapados:

- Rechaza entradas no textuales, vacías o mayores a `65536` caracteres (`invalid_json`), caracteres de control no escapados `< 0x20`, escapes inválidos, pares sustitutos/hexadecimales malformados, números con ceros iniciales no válidos, `NaN`/`Infinity` y basura al final de la cadena.
- Decodifica formalmente cada nombre de propiedad (`parseString`) y verifica unicidad mediante `Set` independiente por cada objeto JSON en cualquier profundidad (**raíz y objetos anidados**), lanzando `Error('duplicate_json_key')` tanto ante repeticiones literales como equivalentes Unicode (`"\u0073cope"` y `"scope"`).
- Mantiene representación textual exacta (`ctx.source`) mediante `JSON.parse` en la lista blanca `preserveIntKeys` (`['user_id']` en `egress.cjs`, `['user_id', 'id']` en `oauth.cjs`) para enteros sin comillas mayores a `Number.MAX_SAFE_INTEGER` (`9007199254740993123`).

## 3. Puntos de integración y garantías

1. **`egress.cjs:createMediator` (`POST /oauth/token` HTTP 200):** parsea con `parseStrictJson(rawBodyText, ['user_id'])`. Si hay claves duplicadas o JSON malformado, no llama `boundTokens.set(...)` (el token nunca queda vinculado en el mediador).
2. **`egress.cjs:startMediatorProcess` (`POST /mediate`):** valida la carga interna recibida desde `api` con `parseStrictJson`.
3. **`oauth.cjs:mediatedJson` (`POST /oauth/token` y `GET /users/me`):** al capturar fallo de `parseStrictJson`, clasifica inmediatamente como `rejected` (`reason: 'response_invalid'`) **antes** de emitir `GET /users/me` o cifrar custodia `held`.
4. **`server.cjs:probeEgressPolicy`:** valida la respuesta de `GET /__policy_status` mediante `parseStrictJson`.

## 4. Casos verificados

- Clave duplicada en raíz (`"scope"` + `"scope"`), escape Unicode (`"\u0073cope"` + `"scope"`), clave duplicada en objeto anidado (`"meta":{"id":1,"id":2}`), clave `id` duplicada en `/users/me`, JSON truncado y cola residual (`duplicate_json_key` / `invalid_json`), preservando `"9007199254740993123"` tanto literal como sin comillas en Vitest y en laboratorio mTLS (`CODE_DUP`).
