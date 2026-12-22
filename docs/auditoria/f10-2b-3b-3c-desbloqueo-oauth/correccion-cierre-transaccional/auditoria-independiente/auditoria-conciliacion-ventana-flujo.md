# Auditoría de conciliación por ventana y flujo (`oauth.cjs`, `egress.cjs`, `admin.cjs`)

Se examinó la correlación durable entre `auth_windows` y `flows` y se verificó su comportamiento frente a concurrencia, rechazos, fallos y restauración en PostgreSQL 18 real (`lc3probe01`).

## 1. Reclamo atómico en `oauth.cjs` y correlación en `egress.cjs`

- **Reclamo por ventana (`oauth.cjs:278-288`):** en modo no sintético (`!b.lab`), un CTE único ejecuta `UPDATE auth_windows SET close_reason='flow:'||$1` condicionado a `window_id=$3`, `status='active'`, `close_reason IS NULL`, `token_calls=0`, `expires_at>now()`, generación vigente sin `STOP` en `AUTORIZACION_PUNTUAL` y existencia del flujo `returned` con `session_hash=$2`, pasando ese mismo flujo a `exchanging`.
- **Prueba real de carrera (`T10_concurrent_claim`):** dos ejecuciones paralelas `Promise.allSettled([f1.finish, f2.finish])` compitiendo por una misma ventana activa produjeron exactamente **`1` flujo `held`** (con `close_reason='flow:'||<sha256_64>` y `upstreamTokenCalls=1`) y **`1` rechazo `'closed'`** sin sobrescribir `close_reason`.
- **Correlación obligatoria en `egress.cjs:359`:** `consume_egress_call(...) WHERE EXISTS (SELECT 1 FROM auth_windows WHERE window_id=$1 AND left(close_reason,29)='flow:'||$6)`.
  - Verificado en PostgreSQL 18 (`T11_egress_correlation_neg`): si `close_reason IS NULL`, si `$6` (prefijo de `24` caracteres del `correlationId`) difiere del valor en `flow:`, o si `window_id` no corresponde, PostgreSQL devuelve `0` filas y **`token_calls` permanece en `0`** (`blockReason='window_denied'`, `0` llamadas HTTP externas).
  - La conciliación durable en `admin.cjs:66` **no** usa únicamente el prefijo de `24` caracteres ni proximidad temporal ni nivel `generation`: une por el hash completo de `64` caracteres `aw.close_reason='flow:'||f.state` junto con `f.generation=aw.generation` y `f.identity_id=$2 / aw.seller=$2`.

## 2. Matriz efectiva de clasificación (`admin.cjs:58-68`)

| Condición observada en ventana/flujo | Resultado `admin.cjs` | ¿Bloquea cierre/reapertura? | Evidencia |
|---|---|---|---|
| `aw.status = 'active'` | `ACTIVE` | Sí (`pendingReconciliation=true`) | Inspección `admin.cjs:58` |
| `f.status = 'exchanging'` | `IN_FLIGHT` | Sí (`CLOSED_PENDING_RECONCILIATION`) | Recorrido `None` (`26 s`), fallo `api` |
| `f.status = 'uncertain'` | `UNCERTAIN` | Sí (`UNCERTAIN_REQUIRES_REVIEW`) | Recorridos `None`, `egress`, `Persistence`, `T12_3` |
| `token_calls=0`, `me_calls=0`, `close_reason NOT LIKE 'flow:%'` | `UNUSED` | No (`CLOSED_AND_RECONCILED`) | `T12_1`, cierre normal sin consumo |
| `token_calls=1`, `me_calls=1`, `f.status='held'`, `tokens!=NULL`, identidad coincidente | `HELD` | No (`CLOSED_AND_RECONCILED`) | Recorridos `None` (`3` vínculos), `Expiry` |
| `token_calls=1`, `f.status='rejected'`, `tokens=NULL`, mismo vendedor | `REJECTED` | No (`CLOSED_AND_RECONCILED`) | Recorrido `None` y **prueba OAuth real sintética `T13_1` (`identity_mismatch`)** |
| Token consumido sin asociación `flow:` / identidad / `token_calls=0` con `flow:` (`T13_2`) | `UNRESOLVED` | Sí (`UNCERTAIN_REQUIRES_REVIEW`) | Recorrido `None`, `T11`, `T12_3`, `T13_2` |

## 3. Verificación complementaria de rechazo real sintético (`Sección 13`)

Además del caso SQL inyectado de `run-close-3c.ps1`, Antigravity ejecutó el flujo completo `begin -> prepare -> returned -> finish` contra PostgreSQL 18 (`T13_1` y `oauth-close-audit-3c.test.ts`):
- **Post-token (`identity_mismatch`):** `oauth.cjs` almacena diagnóstico cifrado sin tokens (`tokens=NULL`), conserva `close_reason='flow:<state>'`, consume `1+1`, y `close-auth` emite `result='REJECTED'`, `state='CLOSED_AND_RECONCILED'`.
- **Pre-token post-reclamo (`policy_mismatch`, `HALLAZGO-CT-02`):** al fallar `verifyPolicySymmetry` tras el CTE (`token_calls=0, me_calls=0`), `oauth.cjs:503` coloca `aw.status='consumed'` manteniendo `flow:<state>`, haciendo que `admin.cjs:61,64` clasifique `UNRESOLVED` (`UNCERTAIN_REQUIRES_REVIEW`) pese a `unreconciledTokenWindows=0`. Nunca oculta un incierto, nunca autoriza reapertura por antigüedad y nunca reutiliza una ventana `HELD` previa para ocultar un `UNCERTAIN`/`UNRESOLVED` posterior (`PRIOR_HELD_MASKED_UNCERTAIN_IN_OLD_QUERY`).
