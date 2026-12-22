# Simetría de activación entre API y Egress (`HALLAZGO-02`)

## 1. Diseño del contrato simétrico

La excepción local `LUMAES_IDENTITY_REVIEW=candidate-3c` solo puede operar cuando tanto `api` (`oauth.cjs`/`server.cjs`) como `egress` (`egress.cjs`/`server.cjs`) ejecutan exactamente la misma política y versión de política diagnóstica (`getPolicyDescriptor()` en [`scope-policy.cjs`](../../../../infrastructure/commercial/scope-policy.cjs)):

- `rawReviewValid`: `true` únicamente si la variable no está definida, es cadena vacía o equivale exactamente a `'candidate-3c'`. Cualquier otro valor (`true`, `1`, `CANDIDATE-3C`, `candidate-3b`, espacios) invalida la configuración (`policy_config_invalid`) incluso antes del arranque de `api` y `egress` en `server.cjs:start()`.
- `policyMode`: `'candidate-3c'` o `'strict-classic'`.
- `scopePolicyVersion`: `'scopes-3c-v1'`.

## 2. Capas de bloqueo implementadas

1. **Capa Compose / PowerShell ([`commercial-control.ps1`](../../../../scripts/commercial-control.ps1)):**
   - [`compose.commercial.identity-3c.review.yaml`](../../../../infrastructure/docker/compose.commercial.identity-3c.review.yaml) declara simétricamente `LUMAES_IDENTITY_REVIEW=candidate-3c` solo si el propietario lo incorpora explícitamente en `-ExtraComposeFiles`.
   - `Assert-ControlCompositionParity` compara `services.api.environment.LUMAES_IDENTITY_REVIEW` y `services.egress.environment.LUMAES_IDENTITY_REVIEW` **antes** de ejecutar `open-auth` en PostgreSQL (protegiendo el presupuesto de ventana).
   - Tras recrear `egress`, `api` y `web` en `OpenAuthWindow`, inspecciona las variables y hashes efectivos de imagen en ambos contenedores y ejecuta `server.cjs:probeEgressPolicy` dentro de `api` por mTLS contra `https://egress:8443/__policy_status`.
2. **Capa de transporte mTLS (`egress.cjs` y `server.cjs`):**
   - `egress.cjs:startMediatorProcess` expone `GET /__policy_status` **después** de validar `tlsOptions.requestCert`, `req.socket.authorized` y `allowedPeerCn === 'api'`. Responde `409` si la configuración local es inválida o `200` con el descriptor vivo.
   - `createMediatedTransport` y `oauth.cjs:mediatedJson` envían `apiPolicyMode`, `apiScopePolicyVersion` y `apiReviewValid` en cada petición.
   - `createMediator` (activado con `requirePolicySync: true` en `server.cjs` para el rol `egress`) verifica paridad **antes** de consultar `consume_egress_call` o `boundTokens`, fallando cerrado con `policy_config_invalid`, `policy_sync_required` o `policy_mismatch` con consumo de presupuesto SQL igual a cero.
3. **Capa coordinador (`oauth.cjs`):**
   - `begin()` valida `verifyPolicySymmetry` antes de insertar en `flows` / `permissions` / Redis.
   - `finish()` vuelve a invocar `verifyPolicySymmetry` justo antes de despachar `POST /oauth/token`: si ocurrió deriva entre el inicio y la confirmación, rechaza determinísticamente (`outcome: 'rejected'`, `reason: 'policy_mismatch'`) sin contactar a Mercado Libre ni gastar presupuesto.

## 3. Verificación alcanzada

- Pruebas unitarias y mTLS en proceso en [`oauth-candidate-audit-3c.test.ts`](../../../../apps/api/test/oauth-candidate-audit-3c.test.ts) (`api` solo, `egress` solo, bandera inválida, deriva entre `begin()` y `finish()`, certificado `CN` ajeno rechazado en `/__policy_status` con HTTP `401 peer_denied`).
- En laboratorio multi-contenedor `run-e2e-rem02.ps1`, `E2E_REAL_SERVER_MTLS_SYMMETRY_PASS` acreditó `server.cjs` rol `egress` bloqueando llamada asimétrica `strict-classic` con HTTP `403 policy_mismatch` y `token_calls = 0`.
