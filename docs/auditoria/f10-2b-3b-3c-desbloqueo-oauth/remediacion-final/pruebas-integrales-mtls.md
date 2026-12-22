# Pruebas integrales entre contenedores con canal mTLS real (`Sección 16`)

## 1. Arquitectura del ensayo aislado

Ejecutado mediante `run-e2e-rem02.ps1` y `lab-harness-rem02.cjs` usando exclusivamente la imagen candidata [`lumaescommercial:3c-identity-remediacion-02`](imagen-candidata-final.md) (`sha256:78ed5010...`), redes aisladas dedicadas (`10.241.10.0/24`, `10.241.20.0/24`), certificados X.509 sintéticos, proveedor OAuth simulado (`mlfake`) y PostgreSQL 18 real (`postgres:18-bookworm`), sin contacto externo con Mercado Libre ni Internet.

## 2. Secuencia integral acreditada (pasos 1 a 16)

1. **Composición y guardas PowerShell:** Verificado `compose.commercial.identity-3c.yaml` resolviendo los `7` servicios Node a `:3c-identity-remediacion-02`; comprobado rechazo real en `commercial-backup.ps1` y `commercial-control.ps1` al omitir `-ExtraComposeFiles` o presentar configuración asimétrica `LUMAES_IDENTITY_REVIEW` (`PS_ANTI_DOWNGRADE_AND_SYMMETRY_GUARDS_PASS (3/3)`).
2. **`verify-identity-3c.cjs` en PostgreSQL limpio (`pg0`):** Ejecutado intacto con `LUMAES_IDENTITY_REVIEW=candidate-3c` (`VERIFY_IDENTITY_3C_SCRIPT_PASS`, `held [ 'POST /oauth/token', 'GET /users/me' ]`, replay denegado, `close-auth` -> `PREPARACION`, `Backup`/`Verify` OK).
3. **Mediador real `server.cjs role=egress` (`egress-real:8443`):**
   - Rechaza ausencia de cert cliente y CA ajena.
   - Rechaza certificado válido con `CN` distinto en `/__policy_status` (`HTTP 401 peer_denied`).
   - Aprueba `server.cjs:probeEgressPolicy` con cert `CN=api` (`policyMode: 'candidate-3c'`).
   - Rechaza petición con `apiPolicyMode: 'strict-classic'` (`HTTP 403 policy_mismatch`) con `token_calls = 0` en PostgreSQL (`E2E_REAL_SERVER_MTLS_SYMMETRY_PASS`).
4. **Canje `1+1` por mTLS real entre contenedores (`egress-proc:8443` ↔ `mlfake:8443`):**
   - Con latencia simulada de `3400` ms en `/oauth/token` (`CODE_LATENCY`), el transporte `createMediatedTransport` (`8000` ms) completa `POST /oauth/token` + `GET /users/me` -> custodia `held` con `IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED`, `capabilities: []` y ventana `consumed (1,1)`.
5. **Rechazos determinísticos y validación JSON sobre mTLS:**
   - `CODE_WRONG_USER` -> `rejected` / `identity_mismatch` con diagnóstico `scope` cifrado conservado y cero `/users/me`.
   - `CODE_DUP` (`"\u0073cope"` + `"scope"`) -> `rejected` / `response_invalid` con `tokens = NULL`.
6. **Lector privado CLI en contenedor no privilegio (`uid 1000`):**
   - `node /workspace/commercial/scope-review.cjs --held` montando `/run/secrets:ro`: `CLI_SCOPE_REVIEW_HELD_PASS names=10 identityTail=***3123` (sin secretos ni Seller ID completo).
   - `node /workspace/commercial/scope-review.cjs`: `CLI_SCOPE_REVIEW_REJ_PASS reason=identity_mismatch`.
7. **Cierre conciliado sin `STOP`, bloqueo `rekey`, `STOP` concurrente y `Rehydrate`:**
   - `close-auth` con flujo en vuelo `< 30` s devolvió `inFlightExchanging=1, pendingReconciliation=true` manteniendo `stopped=false`.
   - `rekey` hacia `k2` falló cerrado con `restricted-rekey-disabled` manteniendo `vault_kid='k1'`.
   - `STOP` disparado en `mlfake` durante `/users/me` impidió persistencia `held` (`E2E_STOP_RACE_PASS`).
   - `Backup` -> `Verify` -> `provision.cjs restore` (`pg2`) -> `migrate` -> `guard` -> `rehydrate` -> `upgrade_v3`: **`mode='DESHABILITADO'`, `stopped=true`, `heldCount=1`** y `consume_egress_call` devolviendo `stop_active` (`FULL_REHYDRATE_REM02_PASS`).
8. **Detención limpia de laboratorio:** Contenedores efímeros de prueba detenidos al finalizar (`lumaescommercial` y sus volúmenes intactos).
