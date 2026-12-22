# Pruebas negativas de seguridad y consistencia (`H-05`)

## Corrección documental en suite existente (`H-05`)

En [`apps/api/test/commercial-environment.test.ts`](../../../../apps/api/test/commercial-environment.test.ts#L699) y [`L745`](../../../../apps/api/test/commercial-environment.test.ts#L745) se actualizaron únicamente dos títulos de prueba que anteriormente anunciaban rechazo de permisos duplicados cuando el comportamiento real histórico normaliza duplicados clásicos mediante advertencia informativa (`duplicate: true`). Se conservaron intactas todas las aserciones de seguridad y las terminaciones de línea CRLF (`+2/-2` líneas).

## Matriz de pruebas independientes ampliadas (`oauth-granular-audit-3c.test.ts`)

El archivo [`apps/api/test/oauth-granular-audit-3c.test.ts`](../../../../apps/api/test/oauth-granular-audit-3c.test.ts) reúne `8` pruebas negativas de seguridad ejecutables de forma portátil en `ML_MODE=disabled` usando material criptográfico exclusivamente sintético:

| # | Prueba (`it(...)`) | Requisitos de Sección 17 cubiertos | Resultado esperado |
| :--- | :--- | :--- | :--- |
| 1 | `mantiene invariante validateOAuthScopes...` ([`L99-L134`](../../../../apps/api/test/oauth-granular-audit-3c.test.ts#L99-L134)) | Invariancia de política OAuth, duplicados clásicos vs URN, ausencias, tipos/formatos inválidos, MP y frontera `2048`/`2049`. | Decisiones idénticas en 20 vectores. |
| 2 | `bloquea en egress.createMediator(enforceWindowDb:true)...` ([`L136-L212`](../../../../apps/api/test/oauth-granular-audit-3c.test.ts#L136-L212)) | Mediación BD real simulada ante URN/MP/inventadas, cero `tokens`, cero `/users/me`, `token_binding_mismatch`. | Flujo `rejected` (`scope_unexpected`), `meCalls=0`, `GET /users/me` denegado. |
| 3 | `sella inventario cifrado también ante scope_missing...` ([`L214-L276`](../../../../apps/api/test/oauth-granular-audit-3c.test.ts#L214-L276)) | Ausencia de `offline_access`, log JSON saneado sin scopes, rechazo `null` en malformadas (`\n`) y `2049`. | `names=[]`, `offline_access=false` en `oauth_scope`, `inventory` retorna `null`. |
| 4 | `corrige H-03 en summary()...` ([`L278-L315`](../../../../apps/api/test/oauth-granular-audit-3c.test.ts#L278-L315)) | Clasificación informativa (`ml`, `ml_variant`, `mp_indicator`, `other`, `malformed`, `case_variant`, URN repetidas y malformadas `urn:mp:`). | Distingue variantes y MP sin admitirlas en `names`. |
| 5 | `corrige H-02: protege fragmentos de secretos...` ([`L317-L379`](../../../../apps/api/test/oauth-granular-audit-3c.test.ts#L317-L379)) | Frontera `2048/2049`, `excluded` omitido, vacíos en arreglo, no-arreglo fail-closed, fragmentos `>= 6`, capitalización, IDs y alta entropía. | Redacción conservadora hacia HMAC (`minimized=7`); cero secretos en salida. |
| 6 | `conserva compatibilidad versionada con sobres históricos scopes-3a-v1...` ([`L381-L424`](../../../../apps/api/test/oauth-granular-audit-3c.test.ts#L381-L424)) | Compatibilidad `scopes-3a-v1` + `scopes-3c-v1`, alteración `kid`/`v1`/GCM tag, cambio binding/generación, llave faltante, expirado y `names` manipulados. | `scopes-3a-v1` abre válido; toda alteración lanza `'closed'`, `'missing-key'` o `'expired'`. |
| 7 | `corrige H-04 en scope-review...` ([`L426-L515`](../../../../apps/api/test/oauth-granular-audit-3c.test.ts#L426-L515)) | Último rechazo con `scope=NULL` recupera previo de misma generación con `latestRejection` explícito; corrupto falla cerrado; expirado SQL/TTL; otra generación; `PREPARACION`; `STOP`; sin HTTP en `server.cjs`. | Selección y bloqueos exactos; `server.cjs` no importa `scope-review`. |
| 8 | `impide usar inventario diagnóstico para autorizar flujos rechazados...` ([`L517-L603`](../../../../apps/api/test/oauth-granular-audit-3c.test.ts#L517-L603)) | Diagnóstico no autoriza UI cuarentena, `PREPARACION` cerrada, `refresh_token` bloqueado, 14 rutas comerciales/F13 denegadas (incluyendo `/applications/<app_id>` y `/agents/F13`). | `connectDisabled: true`, `mode_blocked`, `refresh_blocked`, `route_denied`. |

## Cobertura complementaria en PostgreSQL y Docker aislado

La rotación atómica `rekey`, el fallo transaccional al retirar llave prematuramente, la sincronización de marcador y `Rehydrate` tras fallo/rotación se ejecutaron integralmente contra PostgreSQL real dentro del sandbox efímero `lumaremed3c` (documentado en [`pruebas-recuperacion.md`](pruebas-recuperacion.md)), dado que `admin.cjs` opera transacciones `REPEATABLE READ` con PostgreSQL real.
