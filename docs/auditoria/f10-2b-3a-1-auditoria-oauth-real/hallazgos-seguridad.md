# Hallazgos de seguridad y arquitectura · F10.2B.3A.1

Clasificación aplicada: **Crítico**, **Alto**, **Medio**, **Bajo**, **Informativo**.

---

## 1. Hallazgos Críticos

### `F-C01` · Fallo RBAC (`42501`) en consulta del panel `web` tras agregar filtro de `generation` *(introducido y resuelto durante la auditoría)*
- **Evidencia:** Error vivo durante `b3a1_stack_audit.ps1` (paso 7) tras añadir `WHERE generation=$1` al query de `web` en `server.cjs:735`. PostgreSQL rechazó la consulta con `42501 permission denied for table flows` porque `schema.sql:143` otorga al rol `panel` únicamente:
  `GRANT SELECT(status,reason,identity_id,created,updated,session_hash) ON flows TO panel;`
- **Archivo o componente afectado:** `infrastructure/commercial/server.cjs` (rol `web`, línea 735) y `infrastructure/commercial/schema.sql:143`.
- **Condición de reproducción:** Autenticarse como `OWNER` y solicitar `GET /integracion/mercadolibre` cuando `server.cjs` consulta `flows.generation` usando la conexión del rol `panel`. Devuelve `HTTP 500`.
- **Impacto:** Bloqueo total de la interfaz operativa en el navegador durante `AUTORIZACION_PUNTUAL`.
- **Corrección:** Se eliminó `WHERE generation=$1` de la consulta de `web` (rol `panel`), conservando la selección segura por columnas permitidas y el ordenamiento `(status IN ('held','returned','exchanging')) DESC, updated DESC, created DESC LIMIT 1` (los flujos de generaciones cerradas mediante `stop` ya quedan en estado `revoked`). En contraste, `api` (`/internal/oauth/revoke`, línea 485) utiliza el rol `oauth` que sí tiene `SELECT` completo sobre `flows` y conserva `WHERE generation=$1`.
- **Pruebas:** Reconstrucción de `lumaescommercial:2a` (`sha256:e703a796...`) y ejecución completa exitosa de `WEB_REVOKE_POST_CONSUMED_WINDOW_OK` y `OAUTH_REAL_PANEL_AND_MULTITAB_OK` sobre PostgreSQL real (`b3a1synth`).
- **Riesgo residual:** Nulo dentro del contrato RBAC actual. Requiere mantener pruebas integradas contra roles reales de PostgreSQL ante cualquier modificación SQL futura en `server.cjs`.

---

## 2. Hallazgos Altos

### `F-A01` · Incompatibilidad OAuth de scopes y validación laxa de respuesta `/oauth/token`
- **Evidencia:** Revisión de `infrastructure/commercial/oauth.cjs` respecto a la documentación oficial de Mercado Libre (`offline_access read write`) y contrato de respuesta de tokens. `oauth.cjs` requería validación rígida de scopes sin contemplar `write` opcional ni permutaciones de orden, ni garantizaba separación estricta entre permiso concedido por Mercado Libre y permisos internos de Lumaes. Además, `policy()` enviaba un cuerpo dummy sin los 6 campos exigidos tras endurecer `egress.cjs`.
- **Archivo o componente afectado:** `infrastructure/commercial/oauth.cjs` (`validateOAuthScopes`, `finish()`, `policy()`), `infrastructure/commercial/server.cjs` (`ERROR_LABELS`).
- **Condición de reproducción:** Respuesta `200 OK` del proveedor con `scope: "offline_access read write"`, `"write offline_access read"`, scope faltante (`"read"`), desconocido (`"read offline_access admin"`), duplicado (`"read read offline_access"`), o ausencia de `refresh_token`.
- **Impacto:** Riesgo de rechazar la primera autorización real válida por inclusión de `write` en Mercado Libre, o aceptar respuestas malformadas/sin `refresh_token`/sin `expires_in` numérico.
- **Corrección:**
  - Se exportó `validateOAuthScopes(rawScope)` en `oauth.cjs`: exige `read` y `offline_access`, tolera `write` opcional en cualquier orden (`ALLOWED_ML_SCOPES = Set(['read','write','offline_access'])`), rechaza duplicados/whitespace/caracteres inválidos (`scope_invalid`), faltantes (`scope_missing`) y scopes inesperados (`scope_unexpected`).
  - Se exige `refresh_token` no vacío (`refresh_token_missing`) y `expires_in` entero positivo (`Date.now() + payload.expires_in * 1000`).
  - Se mantuvo `write` estrictamente informativo en `flows.scope`: no desbloquea escrituras ni operaciones de negocio en `api`/`worker`/`egress`.
- **Pruebas:** Nuevas pruebas unitarias/integración en `apps/api/test/commercial-environment.test.ts` (bloque `F10.2B.3A.1`) y escenario en vivo `oauth-real-and-panel` con `scope: "offline_access read write"`.
- **Riesgo residual:** Bajo; si Mercado Libre añadiera un nuevo identificador de scope no estándar para esta app, sería rechazado de forma segura (`scope_unexpected`) antes de llamar a `/users/me`, quedando documentada su recuperación en [compatibilidad-scopes.md](compatibilidad-scopes.md).

### `F-A02` · Brechas en el mediador de egreso (`egress.cjs`): vinculación de token, parámetros de canje, TLS/timeout y caída de PostgreSQL
- **Evidencia:** Inspección de `infrastructure/commercial/egress.cjs` y `infrastructure/commercial/server.cjs`. Faltaba:
  1. Verificar en `egress.cjs` que `POST /oauth/token` incluya exactamente las 6 llaves requeridas (`REQUIRED_EXCHANGE_KEYS`), `client_id` coincida con `expectedClientId` (`1932960715884204`) y `redirect_uri` con `https://api.lumaes.store/auth/mercadolibre/callback`.
  2. Vincular el header `Authorization: Bearer ...` de `GET /users/me` al `access_token` exacto entregado en `POST /oauth/token` dentro de esa ventana (`boundTokens`).
  3. Envolver `await getGrant()` dentro del `try/catch` de auditoría para garantizar fail-closed + `api_audit_fallback` en `stderr` si PostgreSQL falla antes del egreso.
  4. Fijar `minVersion: 'TLSv1.2'`, `agent: false` y timeout explícito por reloj (`3500 ms` -> `upstream_timeout`) y sanitizar caracteres de control ASCII en `sanitizeAuditEntry`.
- **Archivo o componente afectado:** `infrastructure/commercial/egress.cjs`, `infrastructure/commercial/server.cjs`.
- **Condición de reproducción:** Solicitud directa mTLS a `egress` con `GET /users/me` portando un Bearer arbitrario, cuerpo `/oauth/token` con `client_id` ajeno o parámetros extra, o caída de `postgres` previa a `mediate()`.
- **Impacto:** Un cliente interno comprometido habría podido consultar `/users/me` con un token arbitrario dentro de una ventana abierta o filtrar parámetros indebidos al proveedor; ante caída temprana de PostgreSQL `mediate()` devolvía rechazo sin rastro fallback estructurado.
- **Corrección:** Se implementaron `REQUIRED_EXCHANGE_KEYS`, validación estricta de `client_id`/`redirect_uri`/PKCE (`43..128`), mapa efímero `boundTokens` de un solo uso con hash SHA-256 + `crypto.timingSafeEqual` (`token_binding_mismatch`), `try/catch` incluyendo `getGrant()` (`audit_db_unavailable` + `api_audit_fallback`), `agent: false`, `TLSv1.2`, timeout `3500 ms` y protección contra cuerpos JSON no objeto (`400 invalid_request`).
- **Pruebas:** Pruebas negativas en `commercial-environment.test.ts` (`invalid_client_id`, `invalid_redirect_uri`, `token_binding_mismatch`, `audit_db_unavailable`) y pruebas en vivo sobre `b3a1synth` (`egress-negatives-and-race` y `egress-pg-down` verificando el JSON limpio en `docker logs b3a1synth-egress-1`).
- **Riesgo residual:** Bajo; `boundTokens` vive en memoria del contenedor `egress` y se invalida si `egress` se reinicia entre el `POST /oauth/token` y el `GET /users/me`.

### `F-A03` · Ventanas de carrera en persistencia `held`, revocación posconsumo, multi-pestaña y prioridad de vista web
- **Evidencia:** Inspección de `oauth.cjs` (`finish()`, `revoke()`) y `server.cjs` (`/internal/oauth/start`, `/internal/oauth/revoke`, vista `web`).
  1. `finish()` usaba `await change(...)` al pasar de `exchanging` a `held`: si la ventana expiraba o el propietario invocaba `CloseAuthWindow` durante la llamada HTTP externa, la actualización a `held` fallaba pese a que Mercado Libre ya había emitido tokens válidos.
  2. `revoke()` en `oauth.cjs` y `/internal/oauth/revoke` en `server.cjs` exigían una fila `auth_windows` en estado `active` sin consumir; tras consumirse la ventana (`token_calls=1`), pulsar `#btn-revoke` era rechazado. Tampoco permitía revocar flujos `'exchanging'` estancados (`>30s`).
  3. `grantsBySessionHash` en `server.cjs` guardaba un único `ticket` por sesión: abrir una segunda pestaña en `/start` sobrescribía el `ticket` de la primera.
  4. `ORDER BY` de `server.cjs` ponía `(status IN ('returned','exchanging')) DESC` antes que `(status = 'held') DESC`, ocultando un token recién custodiado cuando existía una pestaña previa en `returned`.
- **Archivo o componente afectado:** `infrastructure/commercial/oauth.cjs`, `infrastructure/commercial/server.cjs`.
- **Condición de reproducción:** Ventana con TTL corto durante canje HTTP; clic en `#btn-revoke` tras éxito OAuth; abrir 2 pestañas de autorización y completar callback/confirm en distinto orden.
- **Impacto:** Pérdida evitable de tokens válidos ya emitidos por Mercado Libre, imposibilidad de revocar desde el panel después del canje exitoso o estado visual engañoso en multi-pestaña.
- **Corrección:** Persistencia directa de `'held'` condicionada a `WHERE state=$1 AND status='exchanging' AND generation=(SELECT generation FROM installation WHERE NOT stopped)` (mientras `EmergencyStop` sigue impidiendo persistir); `revoke()` basado en `installation` (`NOT stopped`, `mode='AUTORIZACION_PUNTUAL'`) aceptando estados terminales/estancados `>30s`; mapa `grantsByStateHash` + TTL de grant `420s`; `ORDER BY (status IN ('held','returned','exchanging')) DESC, updated DESC, created DESC`.
- **Pruebas:** `commercial-environment.test.ts` (tests de expiración en vuelo, `CloseAuthWindow` concurrente y `revoke` posconsumo) + pruebas integradas en vivo `test-revoke-post-held` (`WEB_REVOKE_POST_CONSUMED_WINDOW_OK`) y `oauth-real-and-panel` (`OAUTH_REAL_PANEL_AND_MULTITAB_OK`).
- **Riesgo residual:** Persiste una ventana residual inherente de red si `postgres` cae o el proceso `api` muere *después* del canje exitoso y antes del `COMMIT` local (documentada en [ventanas-de-carrera.md](ventanas-de-carrera.md)).

### `F-A04` · Defectos en `rehydrate`, `close-auth`, `stop` y validación de custodia en `admin.cjs`
- **Evidencia:** Inspección de `infrastructure/commercial/admin.cjs`:
  1. `rehydrate` insertaba filas de `flows` con el trigger `changes` activo, generando entradas duplicadas en `journal`.
  2. `close-auth` revocaba `pending`/`returned` pero dejaba indefinidamente en `exchanging` los flujos colgados `>30s`.
  3. `stop` (`EmergencyStop`) revocaba `flows` y `panel_sessions`, pero dejaba `active` la fila abierta en `auth_windows`.
  4. `verify`/`rehydrate` no validaban explícitamente que el payload descifrado `held` contuviera `access` no vacío y `expires` numérico finito (`Number.isFinite`).
- **Archivo o componente afectado:** `infrastructure/commercial/admin.cjs`.
- **Condición de reproducción:** Rehidratar un respaldo `.box` con flujos en cuarentena y verificar `SELECT count(*) FROM journal WHERE category='held'`; ejecutar `CloseAuthWindow` con un flujo colgado `>30s`; ejecutar `EmergencyStop` con una ventana abierta.
- **Impacto:** Corrupción histórica de auditoría en `journal` tras restauración, bloqueo residual de flujos estancados o ventanas marcadas `active` aunque el sistema esté en `STOP`.
- **Corrección:** Deshabilitación/rehabilitación transaccional del trigger `changes` sobre `public.flows` dentro de `rehydrate`; transición `UPDATE flows SET status='uncertain'...` para `exchanging > 30s` en `close-auth`; cierre `status='revoked', close_reason='emergency_stop'` en `stop`; validación estricta de `access`, `refresh` y `Number.isFinite(unlocked.expires)` en `verify`/`rehydrate`.
- **Pruebas:** Paso 7, 9 y 10 en `b3a1synth`/`b3a1rec`: `REHYDRATE_DEEP_CHECK_OK held=5 notices=3 aw=22 journalHeld=10 audit=96` (cero duplicación 1:1 en `journal`), limpieza verificada de `stale-exchanging-*` en `CloseAuthWindow`, y `STOP_STATE: t|2|DESHABILITADO|0|0` tras `EmergencyStop`.
- **Riesgo residual:** Nulo dentro de la operación normal; un flujo `exchanging` con `<30s` de antigüedad al momento de `CloseAuthWindow` se respeta para no interferir con un canje en vuelo válido.

---

## 3. Hallazgos Medios

### `F-M01` · Desfase entre imagen en ejecución comercial (`dce3dbb9...`) e imagen auditada (`e703a796...`)
- **Evidencia:** `docker ps` sobre `lumaescommercial` mostró que `api`, `web`, `proxy` y `receiver` continúan ejecutando la imagen pre-3A `sha256:dce3dbb915913fcc14fe0a515b22c9aa537150a5792cf499a328691de214b978` (iniciados `2026-12-17T22:38Z`), sin las correcciones de `F10.2B.3A` ni `F10.2B.3A.1`.
- **Archivo o componente afectado:** Servicios comerciales `api`, `web` (y futuro `egress`).
- **Impacto:** Si el propietario iniciara `AddEgress` / `EgressUp` / `OpenAuthWindow` sin actualizar las imágenes desplegadas, `api`/`web` antiguos no contendrían los fixes de scopes, `token_binding`, `revoke` posconsumo ni `redirect_uri`/`client_id`.
- **Corrección / Tratamiento:** En [guia-propietario-definitiva.md](guia-propietario-definitiva.md) y [revision-reproducible.md](revision-reproducible.md) se incluyó como paso obligatorio previo construir/verificar `lumaescommercial:2a` y recrear selectivamente `--no-deps api web` (y `egress` vía `EgressUp`) **sin reiniciar** `receiver`, `postgres`, `redis`, `proxy` ni `connector`.

### `F-M02` · Ausencia de atomicidad distribuida SQL-red y volatilidad de logs `stderr`
- **Evidencia:** `consume_egress_call` confirma (`COMMIT`) en PostgreSQL antes de emitir la petición HTTPS a `api.mercadolibre.com`; en caso de caída de PostgreSQL antes de `getGrant()` o error en `INSERT INTO api_audit`, el mediador emite JSON sanitizado únicamente por `stderr` (`api_audit_fallback`) y aborta antes del egreso.
- **Archivo o componente afectado:** `infrastructure/commercial/egress.cjs`, `infrastructure/commercial/oauth.cjs`, `infrastructure/commercial/guard_v3.sql`.
- **Impacto:** No existe transacción distribuida 2PC entre PostgreSQL y la API externa de Mercado Libre; además, los registros en `stderr` dependen del ciclo de vida del contenedor (`docker logs`).
- **Tratamiento:** Se prohibió expresamente todo reintento automático (`sin reintento automático` ante `uncertain`), se validó `api_audit_fallback` en `stderr` sin secretos (`PG_DOWN_EGRESS_STDERR_FALLBACK_NO_LEAKS_OK`), y se documentó el procedimiento manual de verificación y recuperación en [ventanas-de-carrera.md](ventanas-de-carrera.md) y [auditoria-consumo.md](auditoria-consumo.md).

### `F-M03` · Alcance real de red en `egress_wan` (garantía de aplicación vs infraestructura)
- **Evidencia:** `compose.commercial.egress.yaml` define la red `egress_wan` sin `internal: true`, otorgando salida IP general del host al contenedor `egress`. Las demás redes (`data`, `cache`, `edge`, `inbox`, `paneldb`) sí son `internal: true`.
- **Archivo o componente afectado:** `infrastructure/docker/compose.commercial.egress.yaml`, `infrastructure/docker/compose.commercial.egress.windows.yaml`.
- **Impacto:** `egress_wan` no es por sí sola un firewall L3/L4 limitado a IPs de Mercado Libre. Si un atacante lograra RCE dentro del contenedor `egress`, la red Docker no impediría conexiones salientes arbitrarias.
- **Tratamiento:** Documentada la separación exacta de garantías en [auditoria-egreso.md](auditoria-egreso.md): `api` no tiene acceso WAN (solo mTLS hacia `egress`), y la restricción de destino descansa en la capa de aplicación (`egress.cjs`: host exacto, rutas, método, DNS/no-IP-literal, `redirect: 'manual'`, mTLS y presupuesto SQL).

---

## 4. Hallazgos Bajos

### `F-B01` · Volumen huérfano `lumaescommercial_egresskey` vacío y sin etiquetas (`Labels: null`)
- **Evidencia:** `docker volume inspect lumaescommercial_egresskey` confirma `CreatedAt: 2026-12-17T23:42:51Z`, `Labels: null`, contenido vacío (`[]`), 0 contenedores adjuntos.
- **Impacto:** No impide `AddEgress` (probado empíricamente en `b3a1rec`: `rc=0`, `EGRESS_PROVISIONED_OK`), pero genera advertencia de Docker Compose (`volume ... already exists but was not created by Docker Compose. Use external: true`).
- **Tratamiento:** Ver análisis completo y comando seguro opcional previa autorización en [verificacion-egresskey.md](verificacion-egresskey.md).

### `F-B02` · Trampas de PowerShell 5.1 al envolver scripts `.ps1`
- **Evidencia:** En Windows PowerShell 5.1: (a) invocar un `.ps1` que declara `$ErrorActionPreference = 'Stop'` redirigiendo `2>$null` desde el llamador convierte cualquier progreso en `stderr` de Docker Compose (`Creating`, `Created`) en excepción `NativeCommandError`; (b) invocar `powershell.exe -File ... -WithWindowsSubnets $false` falla al enlazar `"False"` (`System.String`) a `[bool]`.
- **Impacto:** Solo afecta automatizaciones/wrappers que capturen `2>$null` o invoquen `-File` con booleanos posicionales; no afecta la ejecución interactiva directa por el propietario en consola PowerShell 5.1.
- **Tratamiento:** Documentado el formato exacto de invocación compatible con PowerShell 5.1 en [guia-propietario-definitiva.md](guia-propietario-definitiva.md).

---

## 5. Hallazgos Informativos

- **`F-I01` · Banner estático de `scripts/commercial-backup-wizard.ps1`:** Actualizado (líneas 65–67) para reflejar custodia/estado dinámico con `auth_windows` en lugar de texto estático anterior.
- **`F-I02` · Advertencia `Found orphan containers (lumaescommercial-egress-1)` en `InstallClientSecret`:** `commercial-provision.ps1` invoca `InstallClientSecret` y `VerifyClientSecret` usando `$composeArgs` (sin `compose.commercial.egress.yaml`). Ejecutar `InstallClientSecret` **antes** de `AddEgress`/`EgressUp` evita el warning de contenedor huérfano; si se ejecuta después, el warning es inocuo.
- **`F-I03` · Comportamiento de `VerifyProvision` posterior a `AddEgress`:** `verify-provision.cjs` valida exclusivamente el modo `closed` previo a `AddEgress` (rechaza `/keys/api/egress` y requiere solo `postgres` arriba). Por ello, `commercial-backup-wizard.ps1` exige mantener `lumaescommercial` activo (`VerifyClosed`) al respaldar tras `AddEgress`, y después de `AddEgress` la verificación correcta es `VerifyClosed` + `VerifyEgress` + `VerifyClientSecret`.
