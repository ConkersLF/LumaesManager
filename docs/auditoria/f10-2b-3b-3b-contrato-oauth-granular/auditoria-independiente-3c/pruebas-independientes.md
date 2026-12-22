# Pruebas negativas independientes ejecutadas en testing

Archivo agregado exclusivamente en testing (sin modificar código comercial funcional):  
[`apps/api/test/oauth-granular-audit-3c.test.ts`](../../../apps/api/test/oauth-granular-audit-3c.test.ts) (`6` pruebas independientes de alta cobertura no redundante).

## 1. Justificación y cobertura nueva aportada

| Prueba independiente | Brecha que cubre frente a los 8 casos de Codex | Resultado en Windows (`vitest.cmd`) | Resultado en Linux (`lumaaudit155`) |
|---|---|---|---|
| **1. Bloqueo end-to-end en `egress.createMediator(enforceWindowDb:true)` + `oauth.coordinator`** | Los 8 casos de Codex solo probaban `validateOAuthScopes()` unitariamente. Esta prueba ejercita `oauth.cjs` + `egress.cjs` con `enforceWindowDb: true` y BD simulada de ventanas ante `ml` lectura, `urn:mp:` e `invented`, confirmando `scope_unexpected`, `meCalls = 0`, `tokens = undefined`, `boundTokens` sin poblar y rechazo `token_binding_mismatch` al reintentar `GET /users/me` con el `access_token` devuelto. | Aprobada | Aprobada |
| **2. Precedencia de rechazos y diagnóstico en `scope_missing`** | Demuestra prioridad `scope_invalid_format > scope_unexpected > scope_missing` y verifica que `scope_missing` (`'read write'`) también ejecuta `inventory()` en `oauth.cjs:314`, sella `v2.k1.` en `flows.scope`, mantiene `meCalls = 0` y no guarda tokens. | Aprobada | Aprobada |
| **3. URN repetidas, ML+MP simultáneos y ceguera/asimetría de `summary`/`inventory`** | Demuestra deduplicación en `summary` (`count: 4, unique: 3`) y `names` ante URN repetidas, conteo dual `ml:1, mp:1` en mezcla ML+MP, rechazo de URNs de 2/4 segmentos y `:read` con pérdida literal en `fingerprints`, y documenta la asimetría `URN:MP:` (`opaque`) y `urn:mp:bad::/read-only` (`mp`). | Aprobada | Aprobada |
| **4. Frontera exacta `2048`/`2049`, `excluded` omitido y fuga de fragmentos** | Valida frontera exacta en longitud `2048` vs `2049` (`scope_too_long`, `inventory = null`), `TypeError` si falta el parámetro `excluded`, exclusión efectiva de secreto completo en minúsculas y **vector de brecha**: fragmento parcial de secreto (`slice(0,12)`) escapa a `!s.includes(v)` en `scope-policy.cjs:59`. | Aprobada | Aprobada |
| **5. Manipulación binaria de sobres `v2`, `rekey` destructivo y aislamiento de `scope-review.cjs`** | Verifica rechazo ante swap de `kid` a otra clave válida del mismo anillo, degradación a `v1.`, alteración de AuthTag, inyección en payload `names`, pérdida de lectura (`missing-key`) tras `rekey` sin recifrado de `flows.scope` al retirar `k1`, y ausencia de registro de `scope-review` en `server.cjs`. | Aprobada | Aprobada |
| **6. Prohibición de usar diagnóstico como autorización y bloqueo total en `PREPARACION` / rutas comerciales / `F13`** | Verifica que una fila `rejected` con `scope` `v2.` mantiene `connectDisabled: true`; en `PREPARACION`, `POST /oauth/token` y `GET /users/me` fallan con `mode_blocked`; y en `AUTORIZACION_PUNTUAL`, `refresh_token` falla con `refresh_blocked` y los 14 endpoints comerciales/administrativos/`F13` fallan con `route_denied`. | Aprobada | Aprobada |

## 2. Sonda SQL independiente en PostgreSQL 18 (`lumaaudit155`, transacción aislada con `ROLLBACK`)

Se ejecutó directamente en PostgreSQL del laboratorio `lumaaudit155` (sobre tablas `TEMP` privadas de sesión y `ROLLBACK`, sin alterar `lumaes_test` ni consultar `lumaescommercial`) la consulta real de `infrastructure/commercial/scope-review.cjs:11`:
- Filtró correctamente flujos de generación anterior, vencidos `> 7 días`, `scope_invalid_format` y filas `held`, devolviendo únicamente el rechazo más reciente dentro de vigencia (`valid_latest`).
- Devolvió **`0` filas** al cambiar a `mode = 'AUTORIZACION_PUNTUAL'` y **`0` filas** al fijar `stopped = true` (`SQL_PROBE_EXIT=0`).
