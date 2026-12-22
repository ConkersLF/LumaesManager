# Auditoría específica de expiración SQL y preservación de `close_reason`

Se identificaron mediante búsqueda exhaustiva en `infrastructure/commercial/*.cjs` y `*.sql` **todas** las rutas que escriben `auth_windows.close_reason` y se reprodujeron las secuencias temporales de expiración sobre PostgreSQL 18 real (`lc3probe01`).

## 1. Inventario completo de escrituras a `auth_windows.close_reason`

| Origen | Sentencia exacta | ¿Preserva `'flow:<state>'`? |
|---|---|---|
| `oauth.cjs:279-280` | `UPDATE auth_windows SET close_reason='flow:'||$1 WHERE ... close_reason IS NULL` | Establece el marcador inicial |
| `oauth.cjs:470` (`held`) | `SET status='consumed', closed_at=now(), close_reason=COALESCE(close_reason,'exchange_held') WHERE ... status='active'` | **Sí** (`COALESCE`) |
| `oauth.cjs:503` (`rejected`/`uncertain`) | `SET status='consumed', closed_at=now(), close_reason=COALESCE(close_reason,$2) WHERE ... status='active'` | **Sí** (`COALESCE`) |
| `admin.cjs:202` (`close-auth`) | `SET status=CASE WHEN token_calls>0 THEN 'consumed' ELSE 'closed' END, closed_at=COALESCE(closed_at,now()), close_reason=COALESCE(close_reason,'owner_normal_close') WHERE status='active'` | **Sí** (`COALESCE`) |
| `guard_v3.sql:48` (`consume_egress_call`) | `UPDATE public.auth_windows SET status='expired', closed_at=now(), close_reason='ttl_expired' WHERE window_id=wid AND status='active'` | **No** (sobrescribe sin `COALESCE`) |
| `admin.cjs:184` (`open-auth`) | `UPDATE auth_windows SET status='expired', closed_at=now(), close_reason='ttl_expired' WHERE status='active' AND expires_at<=now()` | **No** (alcanzable solo si `reconciliation` previo no bloqueó por `ACTIVE`) |
| `admin.cjs:256` (`stop`) | `UPDATE auth_windows SET status='revoked', closed_at=now(), close_reason='emergency_stop' WHERE status='active'` | **No** (intencional al incrementar generación) |

## 2. Comportamiento verificado punto por punto ante expiración (`T12_1`–`T12_4`)

1. **Antes de reclamar el flujo (`T12_1`):** `consume_egress_call` devuelve `allowed=false, block_reason='grant_expired'`, marca `status='expired'`, `close_reason='ttl_expired'`. `close-auth` → `UNUSED` + `CLOSED_AND_RECONCILED`.
2. **Después de `gate()`, antes del reclamo CTE (`T12_2`):** si la ventana vence antes de `oauth.cjs:279`, el CTE no reclama y `oauth.cjs` falla en `'closed'` dejando el flujo en `returned` y `close_reason=NULL`. (`close-auth` revoca el flujo a `'revoked'`, `close_reason` pasa a `'owner_normal_close'`, `UNUSED`, cierre limpio).
3. **Después del reclamo CTE y antes de reservar el canje `oauth_exchange` (`T12_2b`):** `guard_v3.sql:48` sí sobrescribe `'flow:<state>'` con `'ttl_expired'` y devuelve `'grant_expired'`; `oauth.cjs` transiciona el flujo a `'uncertain'`. En `close-auth`: aunque la ventana muestra `'UNUSED'` (`token_calls=0` y marcador perdido), **`counts.uncertain=1` mantiene `pendingReconciliation=true` y `state='UNCERTAIN_REQUIRES_REVIEW'`** (no produce falso cierre limpio).
4. **Después de consumir `oauth_exchange` (`token_calls=1`) y antes de `users_me` (`T12_3` — escenario crítico):** `consume_egress_call('users_me')` devuelve `'grant_expired'` y **`guard_v3.sql:48` sobrescribe `'flow:<state>'` con `'ttl_expired'`**. Resultado en PostgreSQL 18: `token_calls=1, me_calls=0`, `flows.status='uncertain'`, `auth_windows.close_reason='ttl_expired'`. `close-auth` pierde la unión `LEFT JOIN`, clasifica la ventana como **`UNRESOLVED`** (`unreconciledTokenWindows=1`, `uncertainFlows=1`), y **bloquea cierre y egresos (`UNCERTAIN_REQUIRES_REVIEW`)**.
5. **Después de validar identidad y persistir `held` (`T12_4` y recorrido `Expiry`):** `oauth.cjs:470` ya cerró `auth_windows.status='consumed'` conservando `'flow:<state>'`. Llamadas tardías a `consume_egress_call` devuelven `'window_inactive'` sin entrar a la rama `expires_at <= now()`, preservando intacto `result='HELD'`. (Solo si un fallo post-`users_me` impidió persistir `held` pero permitió ejecutar antes un tercer call tras vencer el TTL, ocurriría pérdida de `flow:` hacia `UNRESOLVED` fail-closed).

## 3. Impacto y conclusión

- **Ningún escenario permite atribuir una reserva a otro flujo ni produce un cierre limpio incorrecto (`CLOSED_AND_RECONCILED`) cuando existió consumo o duda.**
- El defecto `HALLAZGO-CT-01` tiene frecuencia limitada únicamente a la ventana temporal exacta en que `expires_at` caduca en medio de `finish()`, cuyo impacto operativo es un **bloqueo fail-closed (`UNCERTAIN_REQUIRES_REVIEW`)** que exige revisión administrativa manual en `flows`, `auth_windows` y `api_audit` (y revocación externa en Mercado Libre si hubo HTTP 200 de canje).
- Un caso secundario detectado estáticamente es que `admin.cjs:61` (`aw.close_reason NOT LIKE 'flow:%'`) evaluaría a `UNKNOWN` si existiera alguna fila `closed`/`expired` con `close_reason IS NULL`, clasificándola conservadoramente como `UNRESOLVED`.
