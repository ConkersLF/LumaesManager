# Resumen ejecutivo · Remediación final previa a la preparación operativa OAuth (F10.2B.3B.3C)

## 1. Alcance y propósito

Esta actividad ejecuta la remediación técnica y operativa de los hallazgos acreditados en la auditoría independiente de [`F10.2B.3B.3C`](../auditoria-independiente/resumen.md) sin salir de esta subfase, sin ampliar la allowlist ni la gramática operativa OAuth (`validateOAuthScopes` / `identityScope`), sin añadir rutas al mediador de egreso, sin tocar producción (`lumaescommercial`) y sin ejecutar nuevas solicitudes hacia Mercado Libre.

## 2. Hallazgos atendidos y resultado

- **`HALLAZGO-01` (Coherencia de imágenes Compose y anti-degradación):** Corregido. [`compose.commercial.identity-3c.yaml`](../../../../infrastructure/docker/compose.commercial.identity-3c.yaml) actualiza los `7` servicios Node comerciales (`provision`, `migrate`, `web`, `proxy`, `receiver`, `api`, `egress`) a `lumaescommercial:3c-identity-remediacion-02` sin activar `LUMAES_IDENTITY_REVIEW`. Se añadieron `-ExtraComposeFiles` a `commercial-backup.ps1` y guardas de paridad/anti-degradación (`-AllowLegacy2A` explícito, bloqueado si existen contenedores candidatos) en los tres scripts operativos.
- **`HALLAZGO-02` (Simetría de activación OAuth):** Corregido. La activación opcional se aisló en [`compose.commercial.identity-3c.review.yaml`](../../../../infrastructure/docker/compose.commercial.identity-3c.review.yaml). `egress.cjs` expone `GET /__policy_status` autenticado por mTLS (`allowedPeerCn: 'api'`) y bloquea asimetrías (`policy_mismatch`, `policy_config_invalid`, `policy_sync_required`) antes de `consume_egress_call`; `oauth.cjs` valida simetría antes de `begin()` y antes de `POST /oauth/token` en `finish()`; `commercial-control.ps1` verifica simetría previa y por mTLS tras recrear contenedores.
- **`HALLAZGO-03` (Clasificación determinística de respuestas OAuth):** Corregido en `oauth.cjs`: divergencias HTTP 200 JSON (`user_id`, `access_token`, `refresh_token`, `token_type`, `expires_in`, JSON ambigua/inválida) clasifican determinísticamente como `rejected` (`identity_mismatch`, `identity_missing`, `token_invalid`, `token_expired`, `refresh_token_missing`, `response_invalid`, `policy_*`) conservando diagnóstico `scope` cifrado cuando resulta seguro y eliminando ramas inalcanzables en `/users/me`. Los fallos de red/5xx/DB/custodia permanecen en `uncertain` sin reintentos.
- **`HALLAZGO-04` (Rechazo estricto de claves JSON duplicadas):** Corregido mediante `parseStrictJson` en `common.cjs`, integrado tanto en `egress.cjs` (antes de `boundTokens.set` y en `/mediate`) como en `oauth.cjs` (`POST /oauth/token` y `GET /users/me`), rechazando duplicados en raíz, objetos anidados y escapes Unicode conservando representación textual `> 2^53`.
- **`HALLAZGO-05` (Diagnóstico enriquecido sin ampliar elegibilidad):** Mejorado de manera estrictamente informativa (`summary()` ampliado y campo `variants` cifrado para variantes sintácticas seguras, manteniendo `names` estricto y `urn:mp:` / fragmentos sensibles únicamente en HMAC). Se documentan las alternativas **A** y **B** para decisión posterior del propietario.
- **`HALLAZGO-06` (Lector CLI privado de `held`):** Implementado `--held` (`selectAndOpenHeldDiagnostic`) en [`scope-review.cjs`](../../../../infrastructure/commercial/scope-review.cjs), estrictamente local, bajo `PREPARACION`, `!stopped`, generación vigente, `capabilities=[]`, identidad verificada y vigencia de 7 días, sin exponer tokens, llaves ni identidad completa.
- **`HALLAZGO-07` y `HALLAZGO-08` (Cierre conciliado y presupuestos temporales):** Implementado reporte de `inFlightExchanging`, `uncertainFlows`, `unreconciledTokenWindows` y `pendingReconciliation` en `admin.cjs close-auth` (usando categoría permitida `auth_closed`) y espera acotada sin `EmergencyStop` automático en `commercial-control.ps1`; ajustado el presupuesto mTLS en `server.cjs` (`createMediatedTransport` `4500 -> 8000` ms, `callApiInternal` `4000 -> 17000` ms, `proxy` `4000 -> 18500` ms, `requestTimeout: 20000` ms).
- **`HALLAZGO-09` y `H-07` (Guía operativa revisada y custodia externa):** Preservado `lumaescommercial` intacto (`7` contenedores en `Exited (255)`, `10` volúmenes, sin `egresskey`); actualizada guía paso a paso ante recuperación controlada de PostgreSQL y mantenido `H-07` pendiente de confirmación del propietario.

## 3. Verificación posterior al último cambio funcional

- **Compilación y estáticos:** `pnpm.cmd build` (`0`), `pnpm.cmd typecheck` (`0`, `7` paquetes), `pnpm.cmd lint` (`0`).
- **Suite Vitest completa en Linux (`lumaaudit155`):** **`46/46` archivos / `837/837` pruebas aprobadas** (`0` omitidas, `0` fallidas; `--exclude infrastructure/commercial/verify-provision.test.cjs --no-file-parallelism`), junto con **`79/79` escenarios WireMock** (`node /lab/lab.mjs test`).
- **Controles POSIX en nueva imagen (`lumaescommercial:3c-identity-remediacion-02`):** **`13/13` controles aprobados**.
- **Laboratorio integral multi-contenedor (`run-e2e-rem02.ps1`):** `scripts/verify-identity-3c.cjs`, mTLS real con `server.cjs` (`/__policy_status`, bloqueo asimétrico previo al presupuesto SQL, latencia `3400` ms), `scope-review.cjs --held` y rechazado ejecutados como `uid 1000`, `close-auth` conciliado, bloqueo de `rekey`, `STOP` en vuelo, `Rehydrate` completo (`stopped=true`, `mode=DESHABILITADO`) y `3/3` guardas PowerShell.
- **Pruebas heredadas sin cambios en UI:** **`60/60` comprobaciones visuales generales** (componente visual sin cambios) y **`favicon` menor diferido**.

## 4. Decisiones independientes de cierre

- **Decisión A — Remediación técnica:** **`APROBADA`**
- **Decisión B — Preparación operativa:** **`LISTA CON CONDICIONES`** (el entorno comercial continúa detenido en `Exited (255)` sin `egresskey` ni `Client Secret`, y `H-07` sigue pendiente de confirmación del propietario)
- **Decisión C — Autorización comercial:** **`NO-GO COMERCIAL`**
