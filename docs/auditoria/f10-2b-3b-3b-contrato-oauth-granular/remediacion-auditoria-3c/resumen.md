# Resumen ejecutivo — Remediación de la auditoría independiente (`F10.2B.3B.3C`)

## Alcance y resultado global

Se completó dentro de `F10.2B.3B.3C` (sin crear nuevas fases, sin desbloquear OAuth real y sin desplegar cambios en producción) la remediación técnica y documental de los hallazgos acreditados tras la auditoría independiente de `49421b6`:

- **Decisión técnica:** **`APROBADA CON OBSERVACIONES`** ([`decision-cierre.md`](decision-cierre.md)).
- **Decisión comercial:** **`NO-GO COMERCIAL`** (`F10.2B.3B.3C` **no** se declara funcionalmente concluida).

## Síntesis por hallazgo

- **`H-01` (Reproducibilidad, corregido):** corregido el comando PowerShell en [`preparacion-3c.md`](../preparacion-3c.md#L16-L30) distinguiendo subconjunto portable Windows (`17 passed | 31 skipped` de `48`, más `8/8` independientes) frente a Linux/POSIX (`48/48` en `lumaaudit155` y `13/13` POSIX en `--tmpfs`). Ver [`correccion-reproducibilidad.md`](correccion-reproducibilidad.md).
- **`H-02` (Protección diagnóstica, corregido):** endurecido [`scope-policy.cjs`](../../../../infrastructure/commercial/scope-policy.cjs) (`scopes-3c-v1`) con default seguro `excluded = []`, redacción fail-closed ante argumento no-arreglo, protección de secretos completos y fragmentos `>= 6` caracteres sin distinguir mayúsculas, y minimización HMAC conservadora ante IDs o payloads de alta entropía. Ver [`proteccion-diagnostico.md`](proteccion-diagnostico.md).
- **`H-03` (Clasificación informativa, corregido):** enriquecido `summary()` e `inventory()` con métricas estrictamente informativas (`ml`, `ml_variant`, `mp`, `mp_indicator`, `other`, `malformed`, `urn_variant`, `case_variant`, `opaque`) conservando compatibilidad de lectura sobre sobres `scopes-3a-v1` y manteniendo invariante `validateOAuthScopes`. Ver [`clasificacion-informativa.md`](clasificacion-informativa.md) e [`invariancia-politica-oauth.md`](invariancia-politica-oauth.md).
- **`H-04` (Recuperación y rotación, corregido):** [`scope-review.cjs`](../../../../infrastructure/commercial/scope-review.cjs) recupera diagnósticos previos válidos de la misma generación ante rechazos posteriores con `scope=NULL` informando `latestRejection`, falla cerrado ante corrupción y distingue explícitamente generación/expiración/`STOP`/`PREPARACION`; [`admin.cjs`](../../../../infrastructure/commercial/admin.cjs) recifra atómicamente diagnósticos vigentes en `rekey` (`REPEATABLE READ`) preservando `flows.updated` e `until`. Ver [`recuperacion-diagnosticos.md`](recuperacion-diagnosticos.md) y [`rotacion-claves.md`](rotacion-claves.md).
- **`H-05` (Consistencia de pruebas, corregido):** alineados 2 títulos heredados en [`commercial-environment.test.ts`](../../../../apps/api/test/commercial-environment.test.ts#L699-L745) y ampliada [`oauth-granular-audit-3c.test.ts`](../../../../apps/api/test/oauth-granular-audit-3c.test.ts) de `6` a `8` pruebas negativas de seguridad. Ver [`pruebas-negativas.md`](pruebas-negativas.md).
- **`H-06` (Adaptador histórico, evaluado y diferido):** documentado el impacto de `connection.ts` sin modificar su validación funcional hasta acreditar scopes granulares oficiales. Ver [`evaluacion-adaptador-historico.md`](evaluacion-adaptador-historico.md).
- **`H-07` (Custodia externa, documentado y pendiente):** guía privada paso a paso para el propietario en [`instrucciones-custodia-externa.md`](instrucciones-custodia-externa.md) sin acceder ni exponer archivos secretos reales.
- **`H-08` (Documentación y entregables, corregido):** actualizaciones aditivas en documentos del proyecto, `21` entregables y paquete ZIP saneado.

## Evidencia consolidada tras el último cambio

- **Build / Typecheck / Lint (Windows):** `BUILD_EXIT=0`, `TYPECHECK_EXIT=0`, `LINT_EXIT=0`.
- **Vitest completo en Linux (`lumaaudit155`):** `45/45` archivos y **`827/827`** pruebas aprobadas (`138.74s`), incluyendo `48/48` en `commercial-environment.test.ts` y `8/8` en `oauth-granular-audit-3c.test.ts`.
- **WireMock y monitoreo integrado (`lumaaudit155`):** `79/79 PASS` escenarios históricos y `MONITOR_EXIT=0` (`60` efectos concurrentes, `100` ciclos schedule, `errors: 0`, Chromium OAuth).
- **Imagen separada (`lumaescommercial:f10-2b-3b-3c-remediacion`, `sha256:390fc1c4...`) y sandbox `lumaremed3c`:** `13/13` controles POSIX aprobados y verificación completa de `rekey`, rollback ante error, respaldo `.box` y `Rehydrate` hacia modo cerrado `DESHABILITADO` sin tocar `lumaescommercial`.
- **Infraestructura comercial:** `lumaescommercial` permanece `running(7)` en `PREPARACION`, Generación 1, Client Secret diferido y sin tercer consentimiento ni llamadas externas a Mercado Libre.

## Índice de entregables (`21`)

- [`estado-linea-base.md`](estado-linea-base.md) · [`matriz-hallazgos.md`](matriz-hallazgos.md) · [`correccion-reproducibilidad.md`](correccion-reproducibilidad.md) · [`proteccion-diagnostico.md`](proteccion-diagnostico.md)
- [`clasificacion-informativa.md`](clasificacion-informativa.md) · [`recuperacion-diagnosticos.md`](recuperacion-diagnosticos.md) · [`rotacion-claves.md`](rotacion-claves.md) · [`retencion-y-respaldos.md`](retencion-y-respaldos.md)
- [`invariancia-politica-oauth.md`](invariancia-politica-oauth.md) · [`evaluacion-adaptador-historico.md`](evaluacion-adaptador-historico.md) · [`instrucciones-custodia-externa.md`](instrucciones-custodia-externa.md) · [`pruebas-negativas.md`](pruebas-negativas.md)
- [`pruebas-recuperacion.md`](pruebas-recuperacion.md) · [`resultados-regresion.md`](resultados-regresion.md) · [`archivos-modificados.md`](archivos-modificados.md) · [`revision-reproducible.md`](revision-reproducible.md)
- [`estado-comercial-protegido.md`](estado-comercial-protegido.md) · [`auditoria-dirigida-codex.md`](auditoria-dirigida-codex.md) · [`decision-cierre.md`](decision-cierre.md) · [`pendientes.md`](pendientes.md)
