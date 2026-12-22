# Archivos modificados y entregables generados

## 1. Código fuente comercial (`infrastructure/commercial/`)

| Archivo | Cambio | Alcance funcional OAuth |
| :--- | :--- | :--- |
| [`infrastructure/commercial/scope-policy.cjs`](../../../../infrastructure/commercial/scope-policy.cjs) | `H-02` + `H-03`: exclusión segura de `excluded` (default `[]`, fragmentos `>= 6`, capitalización, redacción fail-closed ante no-arreglo, minimización ante alta entropía/IDs/a otros namespaces), clasificación informativa enriquecida en `summary()` (`ml`, `ml_variant`, `mp`, `mp_indicator`, `other`, `malformed`, `urn_variant`, `case_variant`, `opaque`) y sobres `scopes-3c-v1` compatibles con `scopes-3a-v1`. | **Sin cambios** en `validateOAuthScopes`. |
| [`infrastructure/commercial/scope-review.cjs`](../../../../infrastructure/commercial/scope-review.cjs) | `H-04`: `selectAndOpenDiagnostic`, CLI `--state`, respaldo desde rechazo posterior `scope=NULL` exponiendo `latestRejection`, fallo cerrado ante corrupción (`diagnostic_corrupt`), distinción de expiración SQL/TTL y aislamiento generacional (`diagnostic_absent` / `diagnostic_other_generation`). | Solo CLI local en `PREPARACION` sin `STOP`. |
| [`infrastructure/commercial/admin.cjs`](../../../../infrastructure/commercial/admin.cjs) | `H-04`: recifrado atómico de `flows.scope` vigentes (`updated > now() - 7 days`, compatibilidad `scopes-3a-v1` y `scopes-3c-v1`) dentro de `REPEATABLE READ` en `rekey`, conservando `item.until`, `item.version` AAD y `flows.updated`, con rollback ante llave faltante y registro `:scopes=<n>`. | Preserva `module.exports = admin` (`server.cjs:198`). |

Archivos comerciales verificados **sin modificaciones**: `oauth.cjs`, `egress.cjs`, `common.cjs`, `server.cjs`, `schema.sql`, `guard_v3.sql`, `operator.py`, `apps/api/src/market/connection.ts`.

## 2. Pruebas (`apps/api/test/`)

- [`apps/api/test/commercial-environment.test.ts`](../../../../apps/api/test/commercial-environment.test.ts#L699-L745): `H-05` — alineación de dos títulos descriptivos de duplicados clásicos manteniendo todas las aserciones y CRLF intactos (`+2/-2` líneas).
- [`apps/api/test/oauth-granular-audit-3c.test.ts`](../../../../apps/api/test/oauth-granular-audit-3c.test.ts): ampliación de `6` a `8` pruebas negativas de seguridad (`H-02`, `H-03`, `H-04`, compatibilidad `scopes-3a-v1`, mediador `enforceWindowDb:true`, `PREPARACION`, `refresh_token`, rutas comerciales y aislamiento HTTP).

## 3. Documentación corregida y actualizada de forma aditiva

- [`docs/auditoria/f10-2b-3b-3b-contrato-oauth-granular/preparacion-3c.md`](../preparacion-3c.md#L16-L30): `H-01` — corrección del comando PowerShell y distinción Windows (`17/48`) vs Linux/POSIX (`48/48`).
- [`CHANGELOG.md`](../../../../CHANGELOG.md): entrada aditiva de remediación preservando historial previo.
- [`docs/PROJECT_STATUS.md`](../../../../docs/PROJECT_STATUS.md): resumen de cierre de remediación preservando entradas históricas.
- [`docs/HANDOFF.md`](../../../../docs/HANDOFF.md): transferencia actualizada para Codex y pendientes privados.
- [`docs/ROADMAP.md`](../../../../docs/ROADMAP.md): registro aditivo de `remediacion-auditoria-3c` manteniendo `NO-GO COMERCIAL`.
- [`docs/TESTING.md`](../../../../docs/TESTING.md): registro exacto de evolución (`811` → `819` → `825` → `827` pruebas en `45` archivos), `79/79` WireMock, `monitor.cjs`, `13/13` POSIX y `lumaremed3c`.
- [`docs/SECURITY.md`](../../../../docs/SECURITY.md): registro de sobres `scopes-3c-v1`, recifrado `rekey` y procedimiento externo pendiente `H-07`.

## 4. Entregables generados (`21` documentos + ZIP saneado)

- Directorio completo: [`docs/auditoria/f10-2b-3b-3b-contrato-oauth-granular/remediacion-auditoria-3c/`](./resumen.md) (`21` documentos Markdown).
- Paquete ZIP saneado: [`docs/auditoria/intercambio/f10-2b-3b-3c-remediacion-auditoria-independiente.zip`](../../intercambio/f10-2b-3b-3c-remediacion-auditoria-independiente.zip).
