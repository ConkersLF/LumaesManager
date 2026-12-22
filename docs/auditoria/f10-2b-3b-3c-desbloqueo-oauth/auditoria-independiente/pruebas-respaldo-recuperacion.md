# Pruebas independientes de respaldo, verificación y recuperación integral (`Rehydrate`) (Sección 21)

## 1. Reproducción de [`scripts/verify-identity-3c.cjs`](../../../../scripts/verify-identity-3c.cjs)

Ejecutada íntegramente en laboratorio sintético privado (`luma3caudit_codex_112819-pg`) contra `lumaescommercial:3c-identity-49421b6-01` (`VERIFY_IDENTITY_3C_EXIT=0`):
- Aprobó recorrido `1+1` sintético (`375` chars, `user_id > 2^53`), denegación de replay, retorno a `PREPARACION`, bloqueo SQL `panel` (`42501`), `backup` en formato 2 y `verify` restaurando `restore_37d5e1fde20b8c86`.
- Verificó rechazo ante alteración de `generation`, `state`, `scope`, `tokens` (GCM tag) y clave equivocada (`assert.rejects(admin(b, 'verify'))`).
- Contenedor `luma3caudit_codex_112819-pg` detenido limpiamente (`Exited (0)`) conservando su almacenamiento.

## 2. Recuperación integral mediante `Rehydrate` sobre instalación sintética nueva (`luma3caudit_iso_113038`)

Dado que Codex no ejecutó `Rehydrate` completo en su informe, esta auditoría sí ejecutó el flujo real completo (`provision.cjs restore` como UID `0:0` → `migrate` → `guard` → `rehydrate` como UID `1000:1000`, seguido de `upgrade_v3` para acreditar bloqueo `egress`) desde un respaldo `.box` real exportado de `pg1` hacia un servidor PostgreSQL 18 nuevo e independiente (`pg3`):

1. **Salida literal de `Rehydrate` (`FULL_REHYDRATE_E2E_EXIT=0`):**
   - `rehydrated quarantine 4 0 format=2 schema=c16ZyAKV4zWe mode=PREPARACION gen=1 deferred=false`
   - `FULL_REHYDRATE_E2E_PASS {"inst":{"stopped":true,"mode":"DESHABILITADO","generation":1,"vault_kid":"k1"},"heldCount":4,"diagCount":1}`
2. **Garantías verificadas directamente en PostgreSQL `pg3` tras `Rehydrate`:**
   - `installation.stopped === true` y `installation.mode === 'DESHABILITADO'`.
   - Todas las credenciales restringidas (`heldCount=4`) conservan `flows.scope === 'IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED'`, `identity_id === seller`, sobre descifrable con `ring` y `capabilities === []`.
   - Inventario diagnóstico previo (`diagCount=1`) preservado en `flows` sin corrupción.
   - Rol `panel` denegado sobre `flows.tokens` (`SQLSTATE 42501`).
   - Tras aplicar `upgrade_v3`, `consume_egress_call(..., 'oauth_exchange', ...)` retorna `{ allowed: false, block_reason: 'stop_active' }` — cero operaciones comerciales, cero renovación, cero ventas y cero mensajería habilitadas.
   - **Nota sobre `migrate` ([`HALLAZGO-01`](hallazgos-seguridad.md)):** estas validaciones funcionan utilizando `admin.cjs` de la imagen candidata; `lumaescommercial:2a` no verifica `capabilities: []` ni `scopes-3c-v1`.
   - Todos los contenedores y volúmenes de `luma3caudit_iso_113038` permanecieron conservados y detenidos al cerrar, sin tocar `lumaescommercial` ni abrir respaldos privados en `D:\RespaldosLumaes\`.
