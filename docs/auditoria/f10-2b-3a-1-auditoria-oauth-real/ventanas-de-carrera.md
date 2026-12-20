# Análisis de ventanas de carrera y concurrencia · F10.2B.3A.1

Archivos analizados: `infrastructure/commercial/guard_v3.sql`, `infrastructure/commercial/oauth.cjs`, `infrastructure/commercial/egress.cjs`, `infrastructure/commercial/server.cjs`, `infrastructure/commercial/admin.cjs`.

---

## 1. Control de presupuesto SQL (`consume_egress_call` en `guard_v3.sql`)

La función `consume_egress_call(p_window_id, p_op, p_install_id, p_generation, p_seller)` ejecuta bajo `SECURITY DEFINER`:
1. `PERFORM pg_advisory_xact_lock(22145);` — serializa en PostgreSQL toda asignación concurrente de presupuesto dentro de una transacción explícita.
2. Verifica `installation` (`NOT stopped`, `mode = 'AUTORIZACION_PUNTUAL'`, `generation = p_generation`, `id = p_install_id`, `seller = p_seller`).
3. Ejecuta actualización atómica condicional sobre `auth_windows`:
   - Para `'oauth_exchange'`: exige `status = 'active'`, `expires_at > now()`, `'oauth_exchange' = ANY(allowed_ops)` y `token_calls = 0`, incrementando a `1`.
   - Para `'users_me'`: exige `status = 'active'`, `expires_at > now()`, `'users_me' = ANY(allowed_ops)` y `me_calls = 0`, incrementando a `1`.
4. **Prueba de carrera concurrente ejecutada:** En `b3a1synth`, dos invocaciones paralelas (`Promise.all`) contra PostgreSQL real devolvieron exactamente `[allowed=true, allowed=false (window_call_limit)]`, y lo mismo al probar `'users_me'`.

---

## 2. Escenarios de carrera evaluados

| Escenario | Comportamiento verificado | Evidencia |
|---|---|---|
| **Dos solicitudes concurrentes (`confirm` o `consume_egress_call`)** | Primera pasa (`exchanging` / `allowed=true`); la segunda recibe conflicto / `window_call_limit`. | `BRW_COMPETING_TABS_RACE_OK` y `EGRESS_POLICIES_AND_SQL_RACE_OK`. |
| **Dos pestañas abiertas en el panel (`/start`)** | `grantsByStateHash` indexa cada flujo por hash de `state` (ya no por sesión única). La pestaña 1 no queda invalidada si el propietario abre la pestaña 2; además, en `server.cjs` la vista prioriza `updated DESC` entre `('held','returned','exchanging')`. | `OAUTH_REAL_PANEL_AND_MULTITAB_OK`. |
| **Expiración de ventana o `CloseAuthWindow` durante intercambio HTTP en vuelo** | Una vez consumido el presupuesto y alcanzado el intercambio (`status='exchanging'`), `finish()` persiste `held` mediante `UPDATE flows ... WHERE state=$1 AND status='exchanging' AND generation=(SELECT generation FROM installation WHERE NOT stopped)` (mientras `CloseAuthWindow` solo limpia flujos `'exchanging'` estancados `>30s`). Así se evita perder tokens válidamente emitidos por Mercado Libre por expiración de TTL mid-flight. | Vitest `F10.2B.3A.1` + `b3a1synth` paso 7 (`CloseAuthWindow`). |
| **Cierre de sesión (`/logout`) o sesión sustituida** | `confirm` y `revoke` validan `session_hash` contra sesión vigente; `/logout` revoca sesión y bloquea el flujo de otra sesión (`session_mismatch`). | `BRW_SWAPPED_SESSION_BLOCKED_OK`, `BRW_LOGOUT_DURING_FLOW_OK`. |
| **`EmergencyStop` (`STOP`) concurrente** | Incrementa `generation`, fija `stopped=true, mode='DESHABILITADO'`, revoca `auth_windows`, `flows` y `panel_sessions`. Impide persistir `held` incluso si una llamada HTTP estuviera terminando (`AND generation=(SELECT generation ... WHERE NOT stopped)`). | `BRW_STOP_DURING_AUTH_OK`, `STOP_STATE: t\|2\|DESHABILITADO\|0\|0`. |
| **Repetición de callback (`/callback`)** | El estado `returned` y `code` solo se usan una vez; repetir el callback con el mismo `code`/`state` falla en `verify`/transición atómica. | `BRW_SINGLE_USE_REPLAY_BLOCKED_OK`. |
| **Caída de PostgreSQL antes del egreso** | `egress.cjs` envuelve `getGrant()` + auditoría en `try/catch`; si PostgreSQL falla antes del envío saliente, falla cerrado (`403 audit_db_unavailable`) sin emitir petición TLS a Mercado Libre y registra JSON sanitizado `api_audit_fallback` en `stderr`. | `EGRESS_PG_DOWN_FAIL_CLOSED_OK`, `PG_DOWN_EGRESS_STDERR_FALLBACK_NO_LEAKS_OK`. |

---

## 3. Ventana residual entre consumo SQL y emisión/persistencia por red (Sin 2PC distribuido)

No existe ni se afirma atomicidad distribuida (2-Phase Commit) entre PostgreSQL local y la API externa de Mercado Libre. Permanecen las siguientes ventanas residuales explícitas:

1. **SQL confirmado -> fallo de red / timeout (`3500 ms`) / caída de `egress` antes de recibir respuesta:**
   - `token_calls` ya vale `1` en PostgreSQL, pero no hay respuesta segura de Mercado Libre.
   - El flujo pasa a **`status='uncertain'`** (`reason='uncertain'`), conservando bloqueado todo **reintento automático** (`code` OAuth es de un solo uso y repetirlo rompería integridad/auditoría).
2. **Mercado Libre entrega `200 OK` (tokens válidos emitidos externamente) -> fallo antes de confirmar `held` localmente (`postgres` cae tras respuesta HTTP, fallo de custodia AES-GCM o caída de proceso `api`):**
   - `oauth.cjs` intenta registrar `status='uncertain'` en `flows`; si PostgreSQL tampoco responde en ese instante, emite log fallback sanitizado `oauth_custody_fallback` en `stderr`.
   - En Mercado Libre la autorización quedó emitida externamente, pero Lumaes Manager no dispone de `refresh_token` utilizable en cuarentena local.
   - **Recuperación obligatoria:** El propietario debe ejecutar `CloseAuthWindow`, diagnosticar infraestructura/respaldo y, de confirmarse ausencia de tokens `held`, revocar la vinculación externamente en la cuenta Mercado Libre (o abrir una nueva ventana puntual limpia una vez restaurado el servicio).
3. **`POST /oauth/token` exitoso (`200`) -> `GET /users/me` falla o devuelve `identity_mismatch` / `scope_*`:**
   - Si falla validación de `scope_*` o falta `refresh_token`, `oauth.cjs` ni siquiera llama a `/users/me` ni cifra tokens (`status='rejected'`).
   - Si `/users/me` falla por red o `identity_mismatch`, tampoco se persiste custodia utilizable (reglas explícitas en [custodia-y-recuperacion.md](custodia-y-recuperacion.md)).
