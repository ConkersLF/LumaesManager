# H-03 — Clasificación diagnóstica informativa

## Archivo modificado

- [`infrastructure/commercial/scope-policy.cjs`](../../../../infrastructure/commercial/scope-policy.cjs) (`version = 'scopes-3c-v1'`, compatible con `legacyVersions = ['scopes-3a-v1']`).

## Hallazgos corregidos en `summary()` e `inventory()`

La auditoría independiente detectó ambigüedades meramente descriptivas cuando los scopes contenían URN no estándar o variantes de capitalización:
1. URNs con distinto número de segmentos (`urn:ml:orders:/read-only`, `urn:ml:mktp:orders:sub:/read-only`) o sufijos distintos (`urn:ml:mktp:orders:read`) necesitaban distinción clara respecto de URNs granulares canónicas.
2. Indicadores de Mercado Pago con mayúsculas (`URN:MP:pay:x:/read-only`) o estructura malformada (`urn:mp:bad::/read-only`) debían señalarse consistentemente.
3. Distinción explícita entre valores opacos, variantes de capitalización, variantes URN y familias desconocidas sin convertir automáticamente a minúsculas para autorizar.

## Estructura informativa resultante (`scopes-3c-v1`)

`summary()` produce métricas estrictamente descriptivas:
- **Validez sintáctica OAuth:** `syntax_valid`, `reason`, `length`, `count`, `unique`, `duplicate`.
- **Scopes clásicos reconocidos:** banderas booleanas `read`, `write`, `offline_access`.
- **Indicadores de dominio/familia:**
  - `ml`: cantidad de URNs canónicas `urn:ml:<dom>:<cap>:/read-only|/read-write`.
  - `ml_variant`: URNs que inician bajo prefijo `ml` con estructura/segmentos/sufijos atípicos.
  - `mp` y booleano `mp_indicator`: detección insensible a mayúsculas/minúsculas de indicadores `urn:mp:...` incluso si están malformados.
  - `other`: URNs de otros namespaces bien formados (`urn:other:svc:item:/read-only`).
- **Calificadores descriptivos y de riesgo:** `ro`, `rw`, `malformed`, `urn_variant`, `case_variant`, `opaque`.

## Reglas de seguridad e invariancia conservadas

- **Ninguna decisión descriptiva autoriza OAuth:** `validateOAuthScopes()` es idéntico antes y después de la remediación (`scope_missing` si falta `read` u `offline_access`; `scope_unexpected` ante cualquier URN granular, MP o valor desconocido).
- **Sin normalización permisiva a minúsculas:** variantes de capitalización incrementan `case_variant` y jamás habilitan scopes en `validateOAuthScopes()`.
- **Sin inferencia por prefijo URN:** `urn:ml:...` variante y `urn:mp:...` nunca entran en `names` como permisos acreditados; permanecen como huellas HMAC en `fingerprints`.
- **Compatibilidad versionada histórica:** `inventory()` sella nuevos sobres con `version: 'scopes-3c-v1'` y `review()` abre tanto sobres históricos `'scopes-3a-v1'` como `'scopes-3c-v1'`, rechazando cualquier `version` o AAD manipulada con `'closed'`.

## Evidencia en pruebas

Verificado en [`apps/api/test/oauth-granular-audit-3c.test.ts`](../../../../apps/api/test/oauth-granular-audit-3c.test.ts#L278-L315) y líneas [`L381-L404`](../../../../apps/api/test/oauth-granular-audit-3c.test.ts#L381-L404):
- URN duplicada: `duplicate: true, count: 4, unique: 3, ml: 1, ro: 1, malformed: 0`.
- Mixta ML + MP: `ml: 1, mp: 1, mp_indicator: true, ro: 1, rw: 1`, excluyendo `urn:mp:` de `names`.
- Variantes de segmentos/sufijos: `ml: 0, ml_variant: 3, urn_variant: 3, malformed: 3`, con `varReview.names = []` y `fingerprints.length = 3`.
- Variantes MP: `URN:MP:pay:x:/read-only` (`mp: 1, mp_indicator: true, malformed: 1, urn_variant: 1, case_variant: 1, opaque: 0`) y `urn:mp:bad::/read-only` (`mp: 1, mp_indicator: true, malformed: 1, urn_variant: 1`).
- Compatibilidad retroactiva de sobre `scopes-3a-v1` confirmada sin degradar la verificación de tag/AAD/binding/llave/expiración.
