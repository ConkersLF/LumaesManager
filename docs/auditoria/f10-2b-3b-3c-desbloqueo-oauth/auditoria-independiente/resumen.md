# Resumen ejecutivo — Auditoría independiente de implementación candidata OAuth (`F10.2B.3B.3C`)

## Veredicto y tres decisiones independientes

- **A. Auditoría técnica de la candidata:** **`APROBADA CON OBSERVACIONES`** ([`decision-auditoria.md`](decision-auditoria.md))
- **B. Preparación para un futuro tercer intento:** **`LISTA CON CONDICIONES`** (condiciones imprescindibles detalladas en [`decision-auditoria.md`](decision-auditoria.md) e impedimentos `HALLAZGO-01` y `HALLAZGO-02` que deben resolverse antes de promover o consentir)
- **C. Autorización comercial:** **`NO-GO COMERCIAL`**

## Principales resultados acreditados y hallazgos críticos

1. **Imagen y árbol local consistentes, pero overlay Compose incompleto (`HALLAZGO-01` [ALTA]):** la imagen `lumaescommercial:3c-identity-49421b6-01` coincide con el ID `sha256:3f35dad4...` y los 5 hashes SHA-256 locales (`verificacion-imagen-candidata.md`). Sin embargo, [`compose.commercial.identity-3c.yaml`](../../../../infrastructure/docker/compose.commercial.identity-3c.yaml) solo sustituye `api` y `egress`, dejando a **`migrate` (`admin.cjs`) en `lumaescommercial:2a`** (`admin.cjs=7c2154ce`, carente de `restricted-rekey-disabled`, de verificación 3C en `Verify`/`Rehydrate` y de `scopes-3c-v1`).
2. **Desalineación `LUMAES_IDENTITY_REVIEW` entre `api` y `egress` (`HALLAZGO-02` [ALTA]):** si `api` activa `candidate-3c` y `egress` no, `POST /oauth/token` responde `200` al proveedor, `egress` omite vincular el token, `/users/me` falla por `token_binding_mismatch` y se pierde tanto la ventana única como el diagnóstico cifrado (`scope = NULL`). Faltan validación cruzada y preservación automática en `OpenAuthWindow`.
3. **Canal mTLS real entre contenedores independientes acreditado:** validado con `server.cjs` (`egress`) sin modificar y par multi-contenedor `api ↔ egress-proc` (`luma3caudit_iso_113038`, red interna sin salida WAN): rechaza falta de certificado, CA no confiable, certificado `web`, `CN` equivocado (`401 peer_denied`), `correlationId`/bearer incorrectos, replay, rutas operativas y pérdida de vínculo tras reinicio de `egress` (`pruebas-mtls-procesos.md`).
4. **Riesgos y defectos acotados adicionales:**
   - **`HALLAZGO-03` [MEDIA]:** `oauth.cjs:336` marca `user_id` divergente en `/oauth/token` como `uncertain` sin diagnóstico en lugar de `rejected`/`identity_mismatch`.
   - **`HALLAZGO-04` [MEDIA]:** falta bloqueo de claves JSON duplicadas en `oauth.cjs:298` y `egress.cjs:467`.
   - **`HALLAZGO-05` [MEDIA]:** la candidata exige gramática `urn:ml:<s2>:<s3>:/(read-only|read-write)` sin `_`, `2`/`4` segmentos, `global` ni repetidos; además segmentos `> 32` chars o con `_` quedan solo como HMAC opaco en diagnóstico si hay 3er rechazo (`riesgo-tercer-rechazo.md`).
   - **`HALLAZGO-06` [MEDIA]:** no existe CLI para revisar scopes dentro de `held` sin descifrar `tokens` vivos (`revision-diagnostico-held.md`) y `rekey` aborta globalmente sin resolver atomicidad SQL/archivos (`auditoria-rotacion-claves.md`).
   - **`HALLAZGO-07`/`08` [BAJA]:** distinción `CloseAuthWindow` blando (`< 30 s` → `held`) frente a `EmergencyStop` (bloquea custodia y revoca, probado en PG real), más margen de timeout en `createMediatedTransport`.
5. **Recuperación `Rehydrate` y diagnóstico de contenedores comerciales (`HALLAZGO-09`):**
   - Ejecutado `Rehydrate` completo en laboratorio nuevo `pg3` (`FULL_REHYDRATE_E2E_EXIT=0`, `stopped=true, mode=DESHABILITADO, heldCount=4, panel 42501, stop_active` en `consume_egress_call`).
   - Los 7 contenedores `lumaescommercial` muestran parada simultánea externa a las `2026-12-21T14:22:44Z` (`Exited 255`, `OOM=false`, `Restart=no`), mientras todas las demás pilas con `Restart=unless-stopped` arrancaron a las `14:32:58Z`. Se conservan los 10 volúmenes; `H-07` sigue pendiente del propietario.
6. **Pruebas ejecutadas después de la auditoría (`resultados-pruebas.md`):** `typecheck` (`0`), `lint` (`0`), `112/112` en los 4 archivos Vitest afectados en `lumaaudit155` (`52` comercial + `8` remediación + `4` nueva suite candidata [oauth-candidate-audit-3c.test.ts](../../../../apps/api/test/oauth-candidate-audit-3c.test.ts) + `48` market), `13/13` POSIX en candidata, `verify-identity-3c.cjs` y laboratorio multi-proceso mTLS/concurrencia/`Rehydrate`; se conservan heredadas las pruebas restantes hasta `835` totales en `46` archivos, `79/79` escenarios y `60` visuales generales.

## Índice de entregables (`24`)

- [`revision-cambios-codex.md`](revision-cambios-codex.md) · [`verificacion-imagen-candidata.md`](verificacion-imagen-candidata.md) · [`auditoria-activacion-candidata.md`](auditoria-activacion-candidata.md) · [`auditoria-politica-scopes.md`](auditoria-politica-scopes.md)
- [`riesgo-tercer-rechazo.md`](riesgo-tercer-rechazo.md) · [`validacion-estructural.md`](validacion-estructural.md) · [`auditoria-identidad.md`](auditoria-identidad.md) · [`auditoria-mediador.md`](auditoria-mediador.md)
- [`pruebas-mtls-procesos.md`](pruebas-mtls-procesos.md) · [`concurrencia-y-stop.md`](concurrencia-y-stop.md) · [`auditoria-custodia-restringida.md`](auditoria-custodia-restringida.md) · [`ausencia-consumidores-operativos.md`](ausencia-consumidores-operativos.md)
- [`revision-diagnostico-held.md`](revision-diagnostico-held.md) · [`auditoria-rotacion-claves.md`](auditoria-rotacion-claves.md) · [`pruebas-respaldo-recuperacion.md`](pruebas-respaldo-recuperacion.md) · [`conciliacion-consumo-api.md`](conciliacion-consumo-api.md)
- [`diagnostico-contenedores-comerciales.md`](diagnostico-contenedores-comerciales.md) · [`plan-recuperacion-comercial.md`](plan-recuperacion-comercial.md) · [`hallazgos-seguridad.md`](hallazgos-seguridad.md) · [`resultados-pruebas.md`](resultados-pruebas.md)
- [`guia-tercer-intento-revisada.md`](guia-tercer-intento-revisada.md) · [`decision-auditoria.md`](decision-auditoria.md) · [`pendientes.md`](pendientes.md)
