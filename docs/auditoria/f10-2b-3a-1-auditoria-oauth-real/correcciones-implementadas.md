# Correcciones implementadas en `F10.2B.3A.1`

Ningún avance posterior a `checkpoint-f10-2b-prepublicacion-comercial` (`d663dafeca42dd5b4b6214a7779bf5c6a30de5d3`) fue revertido. Únicamente se corrigieron defectos acreditados dentro del alcance de la auditoría OAuth/egreso/custodia.

---

## 1. `infrastructure/commercial/oauth.cjs`
- **Validación formal de scopes OAuth (`validateOAuthScopes` exportada):** Exige `read` y `offline_access`, admite `write` opcional en cualquier orden (incluyendo ejemplos oficiales `offline_access read write`), rechaza desconocidos (`scope_unexpected`), duplicados/espacios/caracteres inválidos (`scope_invalid`) y ausentes (`scope_missing`).
- **`refresh_token` y `expires_in` dinámico en `finish()`:** Exige `refresh_token` no vacío (`refresh_token_missing`) y `expires_in` entero positivo calculando `expires` dinámicamente (`Date.now() + payload.expires_in * 1000`), validando antes de consultar `GET /users/me` y sin habilitar ninguna operación interna cuando `write` viene presente.
- **`policy()` y `createMediator`:** Cuerpo dummy de `policy()` completado con las 6 llaves requeridas; `expectedClientId` (`1932960715884204`) y `expectedRedirectUri` propagados al mediador.
- **Persistencia `held` resiliente a expiración/cierre en vuelo:** Reemplazado `await change(...)` al pasar `exchanging -> held` por `UPDATE flows ... WHERE state=$1 AND status='exchanging' AND generation=(SELECT generation FROM installation WHERE NOT stopped)` para conservar tokens legítimamente emitidos durante expiración de TTL o `CloseAuthWindow` concurrente (manteniendo bloqueo absoluto ante `EmergencyStop`), con log fallback sanitizado `oauth_custody_fallback` en `stderr` si falla marcar `uncertain` en caída de PostgreSQL.
- **Revocación posconsumo y flujos estancados (`revoke()`):** Valida estado de `installation` (`NOT stopped`, `mode='AUTORIZACION_PUNTUAL'`, `generation`) sin exigir fila `active` no consumida en `auth_windows`, y permite revocar flujos `'exchanging'` estancados (`updated < now() - interval '30 seconds'`).

## 2. `infrastructure/commercial/egress.cjs`
- **Validación estricta de `/oauth/token`:** Exige exactamente las 6 llaves en `REQUIRED_EXCHANGE_KEYS` (`grant_type`, `client_id`, `client_secret`, `code`, `code_verifier`, `redirect_uri`), `client_id === policyConfig.expectedClientId` (`invalid_client_id`), `redirect_uri === (policyConfig.expectedRedirectUri || DEFAULT_REDIRECT_URI)` (`invalid_redirect_uri`), PKCE `43..128` en modo producción `enforceWindowDb`, rechazo de parámetros extra o ausentes.
- **Vinculación efímera de token en `GET /users/me` (`boundTokens`):** Hash SHA-256 del `access_token` entregado por `POST /oauth/token` ligado a `(windowId, expiration)` y validado con `crypto.timingSafeEqual` como único `Bearer` aceptado en `GET /users/me` (`token_binding_mismatch` en cualquier otro caso, un solo uso).
- **Resiliencia de auditoría, sanitización y transporte TLS:** `await getGrant()` movido dentro del `try/catch` de auditoría (`403 audit_db_unavailable` + `api_audit_fallback` en `stderr` sin fugas ante caída de PostgreSQL); eliminación de caracteres de control ASCII en `sanitizeAuditEntry`; `agent: false`, `minVersion: 'TLSv1.2'` y timeout por reloj explícito de `3500 ms` (`upstream_timeout`) en `https.request`; protección contra cuerpos JSON no objeto (`400 invalid_request`).

## 3. `infrastructure/commercial/server.cjs`
- **Configuración de mediador real:** Propaga `expectedClientId` (`b.app`) y `expectedRedirectUri` (`https://api.lumaes.store/auth/mercadolibre/callback`) a `createMediator`.
- **Soporte multi-pestaña en grants (`grantsByStateHash`):** Cada `/start` registra el `grant` por hash de `state` además de `grantsBySessionHash`, evitando que una segunda pestaña sobrescriba el `ticket` de la primera; TTL extendido a `(AUTH_TTL_SEC + CONFIRM_TTL_SEC) * 1000` (`420 s`).
- **Prioridad coherente y RBAC-seguro en `/internal/oauth/revoke` y vista `web`:**
  - `web` (rol `panel`, limitado por `schema.sql:143` a `(status,reason,identity_id,created,updated,session_hash)` sin acceso a `flows.generation`) y `api` (`/internal/oauth/revoke`, rol `oauth`, con `WHERE generation=$1`) ordenan por `(status IN ('held','returned','exchanging')) DESC, updated DESC, created DESC` (corrigiendo también el hallazgo crítico `F-C01` introducido y detectado durante la auditoría).
  - `/internal/oauth/revoke` permite revocar tras consumirse `auth_windows` y cuando existe `stale_exchanging` (`>30s`).
  - Añadidas etiquetas seguras en `ERROR_LABELS` para `scope_missing`, `scope_unexpected`, `scope_invalid` y `refresh_token_missing`.

## 4. `infrastructure/commercial/admin.cjs`
- **`close-auth`:** Transiciona flujos `'exchanging'` estancados (`>30s`) a `'uncertain'` (`reason='window_closed'`, limpiando `code`/`verifier`) antes de volver a `PREPARACION`.
- **`stop` (`EmergencyStop`):** Marca filas `'active'` de `auth_windows` como `'revoked'` (`close_reason='emergency_stop'`).
- **`rehydrate`:** Deshabilita y vuelve a habilitar el trigger `changes` sobre `public.flows` durante la carga para evitar duplicar filas históricas en `journal`.
- **`verify` y `rehydrate`:** Validación explícita de custodia `'held'` verificando `access` no vacío, `refresh` no vacío, `Number.isFinite(unlocked.expires)` y `row.identity_id === i.seller`.

## 5. `scripts/commercial-backup-wizard.ps1`
- Actualizado el banner informativo (líneas 65–67) para reflejar el modelo vigente con `auth_windows`, `api_audit` y secretos en tiempo de ejecución.

## 6. `apps/api/test/commercial-environment.test.ts`
- Añadidos 3 bloques de pruebas negativas y de contrato `F10.2B.3A.1` cubriendo: permutación/validación de scopes, `expires_in` dinámico, `refresh_token` ausente, expiración/`CloseAuthWindow` mid-flight conservando `held`, `revoke` posconsumo de ventana, validación estricta en `egress.cjs` de `client_id`/`redirect_uri`/llaves, `token_binding_mismatch` en `/users/me` y `api_audit_fallback` ante fallo de `getGrant()`.
