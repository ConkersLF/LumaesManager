# Inventario de archivos modificados y añadidos

Se conservaron intactos los documentos históricos de auditorías previas (`auditoria-independiente/` y `auditoria-independiente-3c/`) y se dejó sin cambios `apps/api/src/market/connection.ts`, `schema.sql`, `guard*.sql` y `f13*.sql`.

## 1. Código de infraestructura comercial

- [`infrastructure/commercial/common.cjs`](../../../../infrastructure/commercial/common.cjs): parser JSON estricto `parseStrictJson` contra claves duplicadas / Unicode y preservación textual `> 2^53`.
- [`infrastructure/commercial/scope-policy.cjs`](../../../../infrastructure/commercial/scope-policy.cjs): `getPolicyDescriptor()`, `summary()` enriquecido, `variants` diagnósticas acotadas e invariante `validateOAuthScopes`/`identityScope`.
- [`infrastructure/commercial/egress.cjs`](../../../../infrastructure/commercial/egress.cjs): `GET /__policy_status` con `allowedPeerCn`, `requirePolicySync`, bloqueo pre-presupuesto SQL (`policy_mismatch`, `policy_config_invalid`, `policy_sync_required`) y `parseStrictJson`.
- [`infrastructure/commercial/oauth.cjs`](../../../../infrastructure/commercial/oauth.cjs): clasificación determinística de rechazos con `trySealDiagnostic`, simetría pre-`begin()`/pre-canje, `parseStrictJson` y eliminación de ramas muertas.
- [`infrastructure/commercial/scope-review.cjs`](../../../../infrastructure/commercial/scope-review.cjs): CLI `--held` (`selectAndOpenHeldDiagnostic`) y ampliación de razones determinísticas recuperables.
- [`infrastructure/commercial/server.cjs`](../../../../infrastructure/commercial/server.cjs): `probeEgressPolicy`, `requirePolicySync: true`, reenvío de descriptor de política y ajuste coherente de timeouts (`8000` / `17000` / `18500` / `20000` ms).
- [`infrastructure/commercial/admin.cjs`](../../../../infrastructure/commercial/admin.cjs): contadores de conciliación en `close-auth` y ampliación de `rekey` para todo diagnóstico `rejected` vigente.

## 2. Orquestación Docker y PowerShell

- [`infrastructure/docker/compose.commercial.identity-3c.yaml`](../../../../infrastructure/docker/compose.commercial.identity-3c.yaml) (actualizado; los 7 servicios Node en `lumaescommercial:3c-identity-remediacion-02`, SHA-256 `C9F2B68E6D53E68E1878D3442B12AC5A2E459C249D773B1EC8E92A4BCA1ED094`).
- [`infrastructure/docker/compose.commercial.identity-3c.review.yaml`](../../../../infrastructure/docker/compose.commercial.identity-3c.review.yaml) (nuevo; activación simétrica explícita, SHA-256 `89E19E03BE567E0AA2DD29F85FE2E9DDD12D74A3A0797FB76FC7C71B388F544D`).
- [`scripts/commercial-backup.ps1`](../../../../scripts/commercial-backup.ps1) (`C5AAC51F81AF81DCEA98A14192156ECFE14D783B303453E1945DD7154CBA30EA`): `-ExtraComposeFiles`, `-AllowLegacy2A`, `Assert-BackupCompositionSafety`.
- [`scripts/commercial-control.ps1`](../../../../scripts/commercial-control.ps1) (`B655475565FA51CA88DD84CEA395E9183A41942BE129A01AF8D2BC4418AF8A15`): paridad de imagen/indicador, verificación mTLS en `OpenAuthWindow` y conciliación acotada en `CloseAuthWindow`.
- [`scripts/commercial-provision.ps1`](../../../../scripts/commercial-provision.ps1) (`2925C3822F6A519434F71C6A0CB30E8131DE34DC7E366F3BF6633706CD2B513B`): `Resolve-ProvisionCompositionParity` y sustitución de `:2a` fijo en `Test-SecretVolumePermissions`.

## 3. Pruebas y documentación

- [`apps/api/test/oauth-candidate-audit-3c.test.ts`](../../../../apps/api/test/oauth-candidate-audit-3c.test.ts) (`D73F62A631A129FB27C2401B6A73A228A5625A120ADC53F47E51DC8D512A04A3`): `6` bloques extensos cubriendo toda la matriz de la Sección 15.
- Expediente [`docs/auditoria/f10-2b-3b-3c-desbloqueo-oauth/remediacion-final/`](resumen.md) (`20` archivos) + paquete [`f10-2b-3b-3c-remediacion-final-oauth.zip`](../../../intercambio/f10-2b-3b-3c-remediacion-final-oauth.zip).
- Actualizaciones aditivas en [`CHANGELOG.md`](../../../../CHANGELOG.md), [`docs/PROJECT_STATUS.md`](../../../../docs/PROJECT_STATUS.md), [`docs/HANDOFF.md`](../../../../docs/HANDOFF.md), [`docs/ROADMAP.md`](../../../../docs/ROADMAP.md), [`docs/SECURITY.md`](../../../../docs/SECURITY.md) y [`docs/TESTING.md`](../../../../docs/TESTING.md).
