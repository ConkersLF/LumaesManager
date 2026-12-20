# Custodia criptográfica y recuperación ante desastres · F10.2B.3A.1

---

## 1. Propiedades criptográficas verificadas (`common.cjs`, `oauth.cjs`, `admin.cjs`)

- **Algoritmo:** `AES-256-GCM` (`sealKey` / `openKey` en `common.cjs`) con IV aleatorio de 12 bytes y tag de autenticación de 16 bytes.
- **Formato del sobre:** `v2.<kid>.<iv>.<ciphertext>.<tag>` (`kid` versionado en `vault_keys`, ejemplo `k1`, soportando rotación `rekey`).
- **AAD completo (Additional Authenticated Data):**
  `[inst.id, inst.seller, inst.app, inst.lab, 'https://api.lumaes.store/auth/mercadolibre/callback', flow.generation].join('|') + flow.state`
  Esto vincula criptográficamente el sobre de tokens a la identidad exacta de instalación (`uuid`), vendedor esperado (`seller` texto), aplicación (`1932960715884204`), modo (`lab=false`), redirect URI exacto, `generation` vigente y `stateHash`.
- **Campos custodiados:** `access` (no vacío), `refresh` (no vacío, obligatorio en `F10.2B.3A.1`), `expires` (timestamp Unix numérico finito calculado dinámicamente con `expires_in`).
- **Identificadores como texto:** `seller`, `app` e `identity_id` se validan y comparan exactamente como cadenas (`^[1-9]\d{0,19}$`, ejemplo `9007199254740993123 > Number.MAX_SAFE_INTEGER`) evitando pérdida de precisión IEEE-754.
- **Aislamiento hacia navegador y logs:** `__Host-owner` y CSRF protegen la UI; `/integracion/mercadolibre` nunca expone `access_token`, `refresh_token`, `client_secret`, `code` ni `error_description` de Mercado Libre; tabla SQL `flows.tokens` es inaccesible para los roles `panel`, `intake`, `audit` y `egress_mediator`.

---

## 2. Escenarios de fallo posterior a entrega de tokens por el proveedor

Si Mercado Libre entregó tokens válidos en `POST /oauth/token`, pero falla una etapa posterior:

| Fallo posterior | Estado en Lumaes Manager | Riesgo de desincronización externa | Acción operativa |
|---|---|---|---|
| **Validación `scope_missing` / `scope_unexpected` / `scope_invalid`** | `flows.status = 'rejected'`, `tokens = NULL`. No se consulta `/users/me`. | Autorización externa activa en Mercado Libre sin custodia local. | `CloseAuthWindow`; revisar scopes en DevCenter; revocar app en cuenta ML si requiere reintento limpio. |
| **Consulta `/users/me` falla por red o `5xx`/`4xx`** | `flows.status = 'uncertain'`, `tokens = NULL`. `auth_windows` consumida. | Tokens emitidos por ML sin custodia local. | Prohibido reintentar el `code`; verificar conectividad y auditar `api_audit`; `CloseAuthWindow`. |
| **`identity_mismatch` (`me.id !== expectedSeller`)** | `flows.status = 'rejected'`, `tokens = NULL`. | Se autorizó con una cuenta de Mercado Libre distinta a la configurada (`seller`). | `CloseAuthWindow`; confirmar sesión correcta de vendedor en Mercado Libre y revocar autorización errónea en la otra cuenta. |
| **Fallo de cifrado local / caída de PostgreSQL durante guardado `held`** | Intenta marcar `uncertain`; si PG sigue caído emite `oauth_custody_fallback` en `stderr` (`tokens = NULL`). | Autorización externa activa sin registro local utilizable. | Restaurar PostgreSQL; confirmar `heldFlows` tras recuperación; si es `0`, revocar en cuenta ML y repetir ventana. |
| **Confirmación HTTP hacia navegador interrumpida *después* del `COMMIT` de `held`** | Tokens **sí** quedaron custodiados en `flows.status='held'`. | Consistencia local intacta. | Recargar `/integracion/mercadolibre`: `web` muestra `"Cuenta en cuarentena · Identidad validada"`. Confirmar con `CloseAuthWindow` (`heldFlows >= 1`). |

---

## 3. Distinción estricta de operaciones de cierre y pausa

1. **Cierre normal de autorización (`CloseAuthWindow`):**
   - Pasa `installation.mode` de `AUTORIZACION_PUNTUAL` a `PREPARACION` sin incrementar `generation`.
   - **Conserva íntegros** los tokens `held` en cuarentena y cierra/marca como `consumed` (si `token_calls > 0`) o `closed` (si `0`) las ventanas `active`, revocando `pending`/`returned` y marcando `exchanging > 30s` como `uncertain`.
2. **Pausa de egreso (`EgressDown`):**
   - Detiene y elimina únicamente el contenedor `egress`, cortando cualquier red saliente `egress_wan`.
   - **No modifica PostgreSQL ni la custodia** (`EGRESS_DOWN_PRESERVED_CUSTODY_OK`: verificados `5` flujos `held` intactos antes y después).
3. **Revocación local desde panel (`#btn-revoke` -> `/integracion/mercadolibre/revoke`):**
   - Funciona tanto durante ventana activa como después de consumirse (`token_calls = 1`).
   - Borra `tokens`, `kid`, `code`, `verifier` localmente (`status = 'revoked'`, `reason = 'owner_revoked'`) en la fila objetivo. **No** revoca automáticamente el permiso en los servidores de Mercado Libre.
4. **Corte de emergencia (`EmergencyStop` / `stop`):**
   - Detiene `connector` y `egress`, incrementa `generation`, fija `stopped = true, mode = 'DESHABILITADO'`, marca `auth_windows` activas como `revoked`, revoca todos los `flows` (borrando tokens/cifrados localmente) y revoca todas las `panel_sessions`.
   - Es destructivo para la custodia local no respaldada externamente (`STOP_STATE: t|2|DESHABILITADO|0|0`).
5. **Revocación externa en Mercado Libre:**
   - Debe realizarla el propietario directamente desde la cuenta vendedora de Mercado Libre (Mi cuenta -> Seguridad / Aplicaciones conectadas -> Lumaes Manager) cuando haya existido un error `uncertain`, `identity_mismatch`, `scope_unexpected`, compromiso o abandono tras emisión.

---

## 4. Verificación sintética de respaldo y restauración (`b3a1synth -> b3a1rec`)

1. `Backup` + `Verify` autenticado (`AES-256-GCM` con clave de 32 bytes base64url externa):
   - Verificado en `b3a1synth` conteniendo flujos `held`, `notices`, `auth_windows` y `api_audit`:
     `BACKUP_VERIFY: restored restore_a99b4a59eb3c9775 5 3 format=2 schema=c16ZyAKV4zWe mode=PREPARACION gen=1 deferred=true`.
   - Verifica integridad descifrando los 5 flujos `held` (incluyendo `access`, `refresh`, `expires`, `identity_id`) en una base temporal aislada y luego `DROP DATABASE`.
2. `Rehydrate` sobre instancia nueva `b3a1rec`:
   - `REHYDRATE: rehydrated quarantine 5 3 format=2 schema=c16ZyAKV4zWe mode=PREPARACION gen=1 deferred=true`.
   - Restauración en estado cerrado seguro: `stopped = true`, `mode = 'DESHABILITADO'`, sesiones revocadas.
   - Recuperación comprobada en `b3a1rec` (`REHYDRATE_DEEP_CHECK_OK held=5 notices=3 aw=22 journalHeld=10 audit=96`):
     - Los 5 tokens `held` descifran con el sobre original y `aad` exacto (`APP_USR_HELD_001`, `TG_HELD_001`, `scope = 'offline_access read write'`).
     - Trigger `changes` en `public.flows` deshabilitado durante la carga: cero duplicados en `journal` (`10 == 10`).
     - `auth_windows`, `notices` y `api_audit` restaurados con secuencia `api_audit_id_seq` sincronizada (`>= auditCnt`).
3. **Distinción operativa:**
   - **Verificación de integridad (`Backup` / `Verify`):** Comprueba localmente el `.box` en una base efímera sin afectar producción (`lumaescommercial`).
   - **Restauración sintética (`b3a1rec`):** Ensayo realizado en proyecto Docker separado.
   - **Recuperación real ante pérdida del servidor:** Requiere un servidor limpio aprovisionado con `provision.cjs restore` + `migrate` + `guard` + `rehydrate` usando la clave de 43 caracteres y, al restaurar `stopped=true`, la regeneración controlada o habilitación explícita según corresponda. No abrir, copiar ni restaurar el respaldo real `lumaescommercial-prep-20261217-155000.box` durante tareas de auditoría.
