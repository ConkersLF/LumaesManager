# Resumen — Tercer intento OAuth (`F10.2B.3B.4`) y preparación de allowlist empírica exacta

## 1. Ejecución controlada de `F10.2B.3B.4` (`lumaescommercial:3c-close-02`)

- **Previo al intento:** cerrada sin uso la primera ventana (`e89dcf5f-146d-4830-8d3e-a788ee50e2ab`, `UNUSED`), añadido `-Action SetOwnerPassword` en [`scripts/commercial-provision.ps1`](../../../scripts/commercial-provision.ps1) para restablecer privadamente `/keys/web/owner_digest` conservando `owner_salt`, verificada autenticación `OWNER` en `PREPARACION` y reabierta ventana `cdcba06e-a7c9-4f01-b2ec-0217f01c22ea` (`900 s`, `LUMAES_IDENTITY_REVIEW=candidate-3c` simétrico en `api` y `egress` verificado por mTLS).
- **Resultado del intercambio (`POST /oauth/token` HTTP `200`, `452 ms` en `egress_mediator`, `468 ms` en `oauth_internal`):**
  - Rechazo determinístico *fail-closed* antes de `GET /users/me` (`me_calls=0`, `tokens=NULL`, `status='rejected'`, `reason='scope_unexpected'`).
  - Ventana cerrada limpiamente con `CloseAuthWindow` → **`CLOSED_AND_RECONCILED`** (`rc=0`) → `EgressDown` (`rc=0`) → `VerifyClosed` (`rc=0`, `7/7` contenedores en `PREPARACION`, `0` puertos host).
  - Respaldo post-intento creado privadamente en `D:\RespaldosLumaes\lumaescommercial-prep-20261222-post-f10-2b-3b-4.box`.

## 2. Inventario empírico completo descifrado (`scope-review.cjs` `scopes-3c-v1`)

El diagnóstico cifrado del flujo rechazado (`vkAd6QftKRwHTlpy7eEJZJpmxMH0JZRIFENvl1JhbM0`) acreditó literalmente **`13/13` scopes (`375` caracteres)** sin elementos malformados ni opacos ni `urn:mp:`:

1. **Clásicos (`3`):** `read`, `write`, `offline_access`.
2. **Globales administrativos (`6`, causa exacta del rechazo bajo `candidate-3c` en `scope-policy.cjs:238-239`):**
   - `urn:global:admin:info:/read-only`
   - `urn:global:admin:info:/read-write`
   - `urn:global:admin:oauth:/read-only`
   - `urn:global:admin:oauth:/read-write`
   - `urn:global:admin:users:/read-only`
   - `urn:global:admin:users:/read-write`
3. **Mercado Libre (`4`):**
   - `urn:ml:all:comunication:/read-write`
   - `urn:ml:mktp:comunication:/read-write`
   - `urn:ml:mktp:invoices:/read-only`
   - `urn:ml:mktp:orders-shipments:/read-only`

## 3. Actualización preparada sin promoción comercial (`NO-GO COMERCIAL`)

- **`scope-policy.cjs`:** añadido modo estricto de lista blanca cerrada **`attested-3b4`** que admite únicamente subconjuntos de los `13` scopes empíricos observados (exigiendo `read` y `offline_access`, rechazando duplicados, URN genéricas `urn:ml:*`, `urn:global:admin:*` fuera de esas `6` y cualquier `urn:mp:*`), manteniendo intactos `strict-classic` (por defecto), `candidate-3c` y `capabilities=[]` (`IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED`, `restricted-none-v1`, `restricted-rekey-disabled`).
- **Overlay y controlador:** nuevo [`compose.commercial.attested-3b4.review.yaml`](../../../infrastructure/docker/compose.commercial.attested-3b4.review.yaml), paridad en [`commercial-control.ps1`](../../../scripts/commercial-control.ps1) aceptando `attested-3b4` solo en simetría `api`/`egress`, e imagen candidata **`lumaescommercial:3c-close-03`** (`sha256:d1c3536dba1b2077c403aed7a473f52d17e8dd20f8159f1a194ed5cade45fb6b`, preservando `:3c-close-02` y anteriores) todavía **no desplegada** en `lumaescommercial`.
- **Verificación:** `3/3` nuevas pruebas en [`oauth-attested-3b4.test.ts`](../../../apps/api/test/oauth-attested-3b4.test.ts) (`22/22` en las `4` suites `oauth-*`, `17/17` portables Windows), `typecheck=0`, `lint=0`, `13/13` controles POSIX y `run-close-3c.ps1 -Fault None`.

## 4. Requisito obligatorio antes de cualquier 4to consentimiento

1. Confirmar la **revocación manual en Mercado Libre** (*Mi perfil → Seguridad / Aplicaciones conectadas → Lumaes Manager*), dado que `POST /oauth/token` respondió HTTP `200` externamente antes del rechazo local.
2. Autorizar expresamente la promoción de **`lumaescommercial:3c-close-03`** (`Up`) y una nueva ventana `OpenAuthWindow` con `-ExtraComposeFiles @($close3c, $attested3b4)`.

## 5. Ejecución autorizada del 4to intento acotado (`lumaescommercial:3c-close-03` + `attested-3b4`) y validación de identidad

- **Promoción y ventana:** `Up` → `VerifyClosed` → `EgressUp` → `OpenAuthWindow` (`900 s`, `window_id=8fe90f31-8d43-462e-8769-c5ee217f8e6d`, simetría mTLS `policyMode=attested-3b4`).
- **Resultado real:** `POST /oauth/token` HTTP `200` (`417 ms` `egress_mediator`, `462 ms` `oauth_internal`) → `GET /users/me` HTTP `200` (`141 ms` `egress_mediator`, `145 ms` `oauth_internal`) → identidad verificada **`663071879`**, custodia cifrada en PostgreSQL (`status='held'`, `kid='k1'`, `scope='IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED'`, **`capabilities=[]`**).
- **Auditoría y cierre:** `CloseAuthWindow` → **`CLOSED_AND_RECONCILED`** (`heldFlows=1`, `result='HELD'`, `rc=0`) → `EgressDown` (`rc=0`) → `VerifyClosed` (`7/7` contenedores en `PREPARACION`, `0` puertos host); `scope-review.cjs --held` acreditó `held_restricted` (`identityVerified=true`, `identityTail='***1879'`, `13/13` scopes empíricos). Pendiente únicamente generar/resguardar respaldo `.box` privado con `held=1` y evaluación posterior de `F10.2B.4` (`NO-GO` operativo vigente).
