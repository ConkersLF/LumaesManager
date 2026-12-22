# Auditoría del diagnóstico cifrado (`flows.scope` y `scope-review.cjs`)

Se auditaron `infrastructure/commercial/scope-policy.cjs`, `scope-review.cjs`, `oauth.cjs`, `common.cjs`, `schema.sql` y `server.cjs`, y se ejecutaron pruebas sintéticas negativas (sin leer datos comerciales reales).

## 1. Propiedades criptográficas y aislamiento verificados

1. **Cifrado autenticado (`common.cjs:197-232`, `scope-policy.cjs:62-73`):**
   - `AES-256-GCM` con IV aleatorio de `12` bytes, AuthTag de `16` bytes y formato versionado `v2.<kid>.<iv>.<body>.<tag>`.
   - Llaveros validados por `validateRing`: llaves base64url exactas de `32` bytes no nulas y distintas del secreto `pkce` y contraseñas de BD.
2. **AAD y Binding (`oauth.cjs:316`, `scope-review.cjs:16`):**
   - `sealKey` vincula `scopes-3a-v1|<installationId>|<app>|<seller>|<generation>|<stateHash>|<kid>` como AAD autenticada.
   - El binding difiere intencionalmente del AAD de custodia de tokens (`oauth.cjs:56`), impidiendo intercambiar sobres entre `flows.tokens` y `flows.scope`, y atando el diagnóstico a instalación, aplicación, vendedor, generación y flujo concretos.
   - Confirmado por prueba independiente: cambiar `kid` en la cabecera del sobre a otra clave válida del anillo, degradar a `v1.`, alterar tag/ciphertext o cambiar generación/binding falla autenticación/validación.
3. **Expiración y validación estructural al abrir (`scope-policy.cjs:68-73`):**
   - `inventory` fija `until = Date.now() + 7 * 86400000`.
   - `review` exige `box.startsWith('v2.')`, `item.version === 'scopes-3a-v1'`, `Number.isSafeInteger(item.until) && item.until > Date.now()` y `item.names.every(n => typeof n === 'string' && shape.test(n))`.
4. **Separación de accesos (`schema.sql:140-149`, `guard_v3.sql:69-75`, `scope-review.cjs`):**
   - Solo `oauth` (escritura/lectura de flujo) y roles administrativos (`admin`/`archive`) acceden a `flows.scope`; `panel`, `intake`, `audit` y `egress_mediator` carecen de `SELECT` sobre `flows.scope`.
   - `scope-review.cjs` no está importado ni registrado en `server.cjs`; requiere sesión administrativa en host Docker con `/keys/admin`.

## 2. Evaluación crítica de riesgos específicos (Sección 13)

1. **Permisos desconocidos fuera de gramática `shape`:**
   - Todo token que no cumpla `^urn:([a-z][a-z0-9-]{0,19}):([a-z][a-z0-9-]{0,23}):([a-z][a-z0-9-]{0,47}):\/(read-only|read-write)$` (por ejemplo URNs de 2 o 4 segmentos, sufijos `:read` sin barra, mayúsculas `URN:...` o cadenas arbitrarias) queda en `fingerprints` como `HMAC-SHA256(key, "scopes-3a-v1\0" + binding + "\0item:" + s)`.
   - **Impacto probado:** `names` queda vacío `[]` y esos identificadores **no son recuperables literalmente** mediante `scope-review.cjs`. Como el `binding` incluye `stateHash`, dos intentos rechazados con el mismo token opaco generan `fingerprints` y `set` distintos, impidiendo correlacionarlos sin una muestra candidata conocida.
2. **Defensa frente a material sensible (`excluded`) vs fragmentos (`Hallazgo H-SEG-01`):**
   - Si el proveedor enviara una URN sintácticamente válida de `shape` que incluyera **exactamente completo** uno de los valores pasados en `excluded` (`[client, access_token, refresh_token, code, code_verifier]` en `oauth.cjs:317`) en minúsculas `[a-z0-9-]`, `!s.includes(v)` lo mueve a `fingerprints`.
   - **Limitación demostrada en prueba (`oauth-granular-audit-3c.test.ts`):** la comprobación `s.includes(v)` (`scope-policy.cjs:59`) **no** bloquea subcadenas/fragmentos del secreto (p. ej. la primera mitad de `client_secret` o `code_verifier`) ni comparaciones con distinta capitalización si alguien inyecta minúsculas, ni protege contra un proveedor hostil que codifique texto ASCII `[a-z0-9-]` arbitrario dentro del segmento de recurso (`<= 48` chars) que satisfaga `shape`.
   - Además, `inventory()` no valida `excluded` con valor por defecto (`[]`), lanzando `TypeError` si se omite el cuarto argumento.
3. **Inyección de información vía `scope`:**
   - En logs (`oauth.cjs:306`) solo se emiten campos fijos numéricos/booleanos de `summary()` (con `length` saturada a `2049`), nunca tokens ni nombres literales; si `parse()` falla (saltos de línea `\n`, `\0`, Unicode, `>`, `2048`), ni `inventory()` se ejecuta ni se guarda `flows.scope`.
   - Si `scope` tiene `<= 2048` caracteres y contiene valores opacos, no aparecen en logs; solo en `names` pueden aparecer cadenas de `shape` si `excluded` no contiene la cadena completa.
4. **Insuficiencia del resumen de `375` caracteres y asimetría `urn:mp:`:**
   - Confirmado que `summary()` colisiona ante conjuntos distintos de igual longitud y estructura (`left` vs `right` en `3C`), y que en `summary()` `urn:mp:...` malformado se contabiliza en `mp` en lugar de `malformed`, mientras que `URN:MP:...` en mayúsculas cae en `opaque` (aunque `validateOAuthScopes` igualmente rechaza ambos).
5. **Solo `scope_unexpected` y `scope_missing` generan inventario (`oauth.cjs:314`):**
   - Verificado por prueba independiente que ambos (`scope_unexpected` y `scope_missing`) llaman a `inventory()`, mientras que `scope_invalid_format` / `scope_too_long` / `scope_empty` / `scope_omitted` dejan `flows.scope = NULL`.
   - **Imposibilidad de uso como autorización:** confirmado en código (`oauth.cjs` y `server.cjs`) y por prueba independiente que `flows.scope` cifrado en fila `rejected` no permite reanudar `finish()`, no autentica `identity_id`, mantiene `connectDisabled: true` y no habilita rutas en `egress`.
