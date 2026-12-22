# Lector privado de diagnóstico para credenciales `held` restringidas (`HALLAZGO-06`)

## 1. Necesidad operativa acreditada

Cuando `LUMAES_IDENTITY_REVIEW=candidate-3c` valida la identidad del vendedor y custodia credenciales en estado `held` con `scope = 'IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED'` (`capabilities = []`), el inventario de permisos recibidos (`evidence` e `inventory`) reside dentro del sobre cifrado `flows.tokens` junto con `access` y `refresh`. Previamente [`scope-review.cjs`](../../../../infrastructure/commercial/scope-review.cjs) solo leía flujos `rejected`.

## 2. Implementación de `scope-review.cjs --held` (`selectAndOpenHeldDiagnostic`)

- **Aislamiento estricto (solo operador CLI local):** [`server.cjs`](../../../../infrastructure/commercial/server.cjs) no importa ni referencia `scope-review.cjs` (comprobado automáticamente en `oauth-granular-audit-3c.test.ts`). Nunca se expone por HTTP, BFF, navegador ni logs ordinarios.
- **Compuertas obligatorias de acceso:**
  1. Instalación presente y coincidente en `id`, `app`, `seller`, `generation` (`SELECT id,app,seller,lab,generation,stopped,mode FROM installation`).
  2. `installation.stopped === false` (falla con `stop_active`).
  3. `installation.mode === 'PREPARACION'` (bloqueado durante `AUTORIZACION_PUNTUAL` o `DESHABILITADO`, `mode_blocked`).
  4. Flujo en `status === 'held'` con `tokens IS NOT NULL`, `scope === 'IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED'` y `identity_id === installation.seller`.
  5. Vigencia física y lógica dentro de la ventana de `7` días (`within_window` SQL y `review()` `until > Date.now()`).
  6. AAD completo de custodia (`[id, seller, app, lab, callback, generation].join('|') + state`) + AAD de `v2.<kid>`, verificando dentro del sobre descifrado `plain.policy === 'IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED'` y `Array.isArray(plain.capabilities) && plain.capabilities.length === 0`.

## 3. Transparencia criptográfica y minimización de salida

- **Descifrado completo en memoria (`fullEnvelopeDecryptedInMemory: true`):** Dado que `access`, `refresh` e `inventory` comparten un único sobre GCM `flows.tokens`, el CLI advierte explícitamente en código y en el JSON devuelto que el sobre completo se descifra en memoria en el proceso efímero `migrate` antes de proyectar el diagnóstico (no se afirma que únicamente se descifren metadatos). No se creó un segundo almacén de tokens.
- **Cero secretos emitidos:** La salida JSON devuelve únicamente `{ ok, status, scopeKind, fullEnvelopeDecryptedInMemory, policy, capabilities: [], identityVerified: true, selectedFlow: { statePrefix, generation, updated, policyMarker, identityTail: '***' + tail, withinWindow }, evidence, diagnostic }`. Nunca imprime `access`, `refresh`, `client_secret`, llaves del llavero `ring`, respuestas OAuth completas ni el Seller ID completo.
- **Rotación diferida conservada:** `admin.cjs rekey` continúa bloqueando con `restricted-rekey-disabled` cuando existen credenciales `held` restringidas.

## 4. Evidencia de ejecución en contenedor real

Ejecutado directamente como usuario no privilegado `1000:1000` montando `/run/secrets:ro` sobre la imagen `lumaescommercial:3c-identity-remediacion-02` (`run-e2e-rem02.ps1`):
- `CLI_SCOPE_REVIEW_HELD_PASS names=10 identityTail=***3123` (validado ausencia de `AT_MTLS_`, secretos y `9007199254740993123`).
- Denegaciones verificadas en pruebas negativas: `stop_active`, `mode_blocked`, `diagnostic_other_generation`, `identity_mismatch`, `diagnostic_expired`, `policy_or_capabilities_mismatch` (manipulación de `capabilities: ['orders']`), `not_restricted_held` y `missing_key`/`custody_corrupt`.
