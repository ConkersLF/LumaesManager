# Auditoría del contrato efectivo de la política OAuth vigente (`scope-policy.cjs`)

Se auditó línea por línea `infrastructure/commercial/scope-policy.cjs` (`L1-77`) y sus consumidores (`oauth.cjs`, `egress.cjs`, `scope-review.cjs`).

## 1. Contrato efectivo observado

### 1.1. `parse(raw)` (`L9-18`)
Evalúa en orden estricto:
1. `raw === undefined` → `'scope_omitted'`
2. `typeof raw !== 'string'` → `'scope_invalid_type'`
3. `raw.length > 2048` → `'scope_too_long'` (límite inclusive `2048`; desde `2049` rechaza)
4. `/[^ \x21\x23-\x5B\x5D-\x7E]/.test(raw)` → `'scope_invalid_format'` (rechaza controles `\x00-\x1F`, `\x7F`, no-ASCII como NBSP `\u00A0`, `"` `\x22` y `\` `\x5C`, acorde con RFC 6749 §3.3 `NQCHAR` + `SP` `\x20`).
5. `raw.split(/ +/).filter(Boolean)` vacío → `'scope_empty'` (tolera espacios múltiples y bordes inicial/final).
6. Normalización: `[...new Set(parts)].sort()`, calculando `duplicate: scopes.length !== parts.length`.

### 1.2. `validateOAuthScopes(raw)` (`L20-29`)
1. Si `parse(raw)` falla, rechaza inmediatamente `{ ok: false, reason, scopes: [] }` (priorizando sintaxis/tipo/longitud sobre semántica).
2. Evalúa `if (scopes.some(s => !basic.has(s))) return reject('scope_unexpected');` donde `basic = {'read', 'write', 'offline_access'}` (sensible a mayúsculas/minúsculas).
3. Evalúa `if (!scopes.includes('read') || !scopes.includes('offline_access')) return reject('scope_missing');`.
4. Si supera todo, retorna `{ ok: true, reason: null, scopes, canonical: scopes.join(' '), duplicate }` (`write` es opcional y no habilita rutas).

### 1.3. `summary(raw)` (`L31-48`) — Descriptivo únicamente
- Ante fallo de `parse(raw)`, devuelve `{ version: 'scopes-3a-v1', length }` (con `length = Math.min(raw.length, 2049)` si es string, o `null` si no lo es).
- Ante éxito de `parse(raw)`, recorre `parsed.scopes` (ya deduplicados; `count` refleja el total bruto de tokens antes de deduplicar y `unique` los únicos):
  - Clasifica `basic` (`read`, `write`, `offline_access` booleanos).
  - Evalúa `shape = /^urn:([a-z][a-z0-9-]{0,19}):([a-z][a-z0-9-]{0,23}):([a-z][a-z0-9-]{0,47}):\/(read-only|read-write)$/`.
  - **Asimetría observada (`L40-41`):** `if (s.startsWith('urn:mp:')) counts.mp++` ejecuta **antes** de verificar `if (!m)`. Como consecuencia:
    - `'urn:mp:bad::/read-only'` (malformado para `shape`) suma `mp: 1` en lugar de `malformed: 1`.
    - `'URN:MP:pay:x:/read-only'` (mayúsculas) no coincide con `startsWith('urn:')` ni `startsWith('urn:mp:')`, por lo que suma **`opaque: 1`** en lugar de `mp` o `malformed` (aunque `validateOAuthScopes` sigue rechazándolo como `scope_unexpected`).
    - Cualquier URN de 2 o 4 segmentos o sufijo distinto de `/read-only` / `/read-write` (p. ej. `urn:ml:orders:/read-only` o `urn:ml:mktp:orders:read`) suma `malformed: 1` y no queda en `names`.

### 1.4. `inventory(raw, ring, binding, excluded)` y `review(ring, binding, box)` (`L51-74`)
- `inventory` guarda `summary`, `names` (solo tokens que cumplen `shape` y no contienen ninguna subcadena no vacía de `excluded`), `fingerprints` (HMAC-SHA-256 ligado a `ring.active`, `version`, `binding` y `'item:' + s`), `set` (HMAC del conjunto canónico) y `until = Date.now() + 7 * 86400000`.
- `inventory` **no** tiene valor por defecto `excluded = []`: invocarla con 3 argumentos arroja `TypeError`.

## 2. Prioridad efectiva entre causas de rechazo

Orden real comprobado:
`scope_omitted` > `scope_invalid_type` > `scope_too_long` > `scope_invalid_format` > `scope_empty` > `scope_unexpected` > `scope_missing`.

## 3. Análisis de la discrepancia sobre duplicados (`L699` vs `L745` en `commercial-environment.test.ts`)

- **Observación:** El caso antiguo (`F10.2B.3A.1`, línea `699`) lleva por título *"valida estrictamente scopes OAuth de Mercado Libre en distintos órdenes y rechaza ausencias, **duplicados**, desconocidos y formatos inválidos"*, pero su cuerpo (líneas `700-743`) **nunca pasa ninguna entrada duplicada**. Cinco líneas después (`L745-750`), el caso añadido en `3B.3A` (*"interpreta SP y conjuntos repetidos"*) afirma exactamente lo opuesto: `'read read offline_access'` y `'offline_access read write read'` son **aceptados** (`ok: true`, `duplicate: true`), normalizados y almacenados como `held`.
- **¿Es solo una inconsistencia documental o cobertura insuficiente?**
  Es **ambas cosas**:
  1. **Defecto documental en la prueba de 3A.1:** el título induce a pensar erróneamente que la suite comprueba el rechazo de duplicados.
  2. **Cobertura y contrato incompletos:** en `validateOAuthScopes`, un rechazo (`ok: false`) suprime la propiedad `duplicate` (`reject = reason => ({ ok: false, reason, scopes: [] })`), por lo que en rechazos (`urn:ml:... urn:ml:...` o `'read read'`) solo se advierte vía `summary` (`count > unique`) y la razón devuelta es `scope_unexpected` o `scope_missing`, nunca un indicador uniforme de duplicado. Además, la suite heredada de `3B.3A`/`3C` no verificaba URN repetidas en `summary`/`inventory` ni aclaraba normativamente qué pasará si Mercado Libre emite dos tokens iguales bajo esquema granular.
- **No se modificó la política ni se alteraron las pruebas históricas existentes.**
