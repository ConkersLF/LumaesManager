# Garantías de respaldo, rotación de claves y `Rehydrate`

## 1. Respaldos históricos conservados

Los respaldos comerciales previos no fueron abiertos, rehidratados ni alterados durante esta actividad:
- `lumaescommercial-prep-20261217-155000.box` (formato 2, generación 1, `PREPARACION`, `Client Secret` diferido, `0` flujos/`api_audit`).
- Respaldo comercial del `2026-12-20` en `D:\RespaldosLumaes\` (formato 2, generación 1, `PREPARACION`) junto a su material privado en `C:\Users\Conkers\.lumaes-custodia\`.
- Los archivos SQL críticos ([`schema.sql`](../../../../infrastructure/commercial/schema.sql), [`guard.sql`](../../../../infrastructure/commercial/guard.sql), [`guard_v2.sql`](../../../../infrastructure/commercial/guard_v2.sql), [`guard_v3.sql`](../../../../infrastructure/commercial/guard_v3.sql)) conservan sus hashes SHA-256 intactos, garantizando total compatibilidad con los snapshots históricos.

## 2. Protecciones añadidas y verificadas

- **Bloqueo anti-degradación en `commercial-backup.ps1`:**
  - `Backup`, `Verify` y `Rehydrate` aceptan `-ExtraComposeFiles` y resuelven `provision` y `migrate` con la imagen unificada `lumaescommercial:3c-identity-remediacion-02`.
  - Si se omite el overlay (resolviendo a `:2a`), se bloquea la operación salvo `-AllowLegacy2A` explícito, y `-AllowLegacy2A` queda igualmente bloqueado si el proyecto posee contenedores candidatos previos.
- **Rotación de llaves (`admin.cjs rekey`):**
  - Conserva el bloqueo temprano `restricted-rekey-disabled` ante credenciales `held` con `plain.policy` antes de modificar `flows` o `installation.vault_kid`.
  - Cuando no existen `held` restringidos, ahora recifra **todo** diagnóstico `rejected` con `flows.scope IS NOT NULL` vigente (`7` días), evitando pérdida silenciosa en rechazos determinísticos (`identity_mismatch`, `token_invalid`, etc.).
- **Cierre seguro en `Verify` y `Rehydrate` (`admin.cjs`):**
  - Ambos validan `capabilities.length === 0`, `policy === 'IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED'`, `evidence.version === 'scopes-3c-v1'`, AAD y GCM tag en `flows.tokens`.
  - `rehydrate` restaura la base completa dejando `installation.mode = 'DESHABILITADO'` y `installation.stopped = true`, revoca sesiones previas y mantiene bloqueado `consume_egress_call` (`stop_active`).

## 3. Custodia externa `H-07`

Permanece **pendiente de confirmación expresa del propietario** la verificación de copia externa cifrada separada para los respaldos `.box` (`D:\RespaldosLumaes\`), claves de recuperación, credencial del túnel comercial (`C:\Users\Conkers\.lumaes-custodia\`) y bundle Git recuperado.
