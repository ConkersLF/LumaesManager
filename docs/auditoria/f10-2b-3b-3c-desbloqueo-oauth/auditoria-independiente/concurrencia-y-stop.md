# Auditoría de concurrencia, cierre voluntario, expiración y STOP (Sección 16)

## Transiciones verificadas

Se auditaron y ejecutaron pruebas contra PostgreSQL 18 real (`luma3caudit_iso_113038-pg1`) y el arnés [`oauth-candidate-audit-3c.test.ts`](../../../../apps/api/test/oauth-candidate-audit-3c.test.ts):
`pending → returned → exchanging → held | rejected | uncertain | revoked`.

| Escenario | Mecanismo observado (`oauth.cjs` / `admin.cjs` / `guard_v3.sql`) | Resultado verificado |
| :--- | :--- | :--- |
| **Doble confirmación concurrente (`Promise.allSettled` contra PG real)** | `UPDATE flows SET status='exchanging' WHERE state=$1 AND status='returned'` atómico | Exactamente 1 ganador (`'held'`) y 1 rechazo (`rowCount=0`); cero dobles canjes (`MTLS_BINDING_AND_RACE_PASS`). |
| **Dos sesiones `OWNER` / sesión distinta** | `grantsByStateHash` / `session_hash === hash(session)` en `flows` | Bloqueado con rechazo de `change()` o `403 session_mismatch`. |
| **Dos solicitudes concurrentes de canje al mediador** | `pg_advisory_xact_lock(22141)` + `token_calls >= 1` en `consume_egress_call` | Solo 1 solicitud consume el cupo (`window_call_limit` en la segunda). |
| **Cierre (`close-auth`) / expiración ANTES del canje o `/users/me`** | `gate()` + `consume_egress_call` verifica `mode='AUTORIZACION_PUNTUAL'`, `status='active'`, `expires_at > now()` | Rechazo directo antes de llamar al proveedor (`mode_blocked` / `grant_expired` / `window_inactive`). |
| **Expiración natural de `auth_windows` en vuelo durante `/users/me`** | Política explícita en `oauth.cjs:365-368` (`!stopped` y `generation` igual) | Probado en PG real (`expire_during_me`): cuando `/users/me` ya completó la validación de identidad y `!stopped`, **`finish()` persiste `'held'`** (`PG_INFLIGHT_EXPIRE_HELD_PASS`). |
| **Cierre blando voluntario (`close-auth` < 30 s) en vuelo durante `/users/me`** | `admin.cjs close-auth` mueve `mode='PREPARACION'` sin incrementar `generation` ni marcar `stopped`, y solo pasa `exchanging` a `uncertain` si `updated < now() - 30s` | **Hallazgo [`HALLAZGO-07`](hallazgos-seguridad.md):** probado en PG real (`PG_INFLIGHT_SOFT_CLOSE_OUTCOME=held {"mode":"PREPARACION","stopped":false,"generation":1}`). Si el flujo llevaba `<30 s` en `exchanging` y `/users/me` ya iba en vuelo, se persiste `held` pese al retorno de `installation.mode` a `PREPARACION`. |
| **`STOP` en vuelo antes, durante o DESPUÉS de recibir `/users/me` y antes de persistir** | `admin.cjs stop` fija `stopped=true`, `generation=generation+1`, revoca `flows` y `auth_windows` | Probado en PG real (`stop_during_me`): `UPDATE ... WHERE status='exchanging' AND generation=(SELECT generation WHERE NOT stopped)` arroja `rowCount=0` y **bloquea toda custodia** (`PG_INFLIGHT_STOP_BLOCKED_PASS`, `{ status: 'revoked', tokens: null, reason: 'stop' }`). |
| **Caída de PostgreSQL / muerte coordinador / muerte mediador** | Sin reintentos; `exchanging` persistente o pérdida en RAM de `boundTokens` | Si cae `api` o `pg`, `flows` permanece `exchanging` hasta `close-auth` (`>30s` → `uncertain`) o `stop`/`revoke`; si cae `egress`, `boundTokens` se borra (`token_binding_mismatch`). No existe atomicidad distribuida entre ML, procesos y SQL. |
