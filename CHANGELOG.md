# Historial de cambios

## Preparación sintética de F10.2B.3B.3C · 2026-12-20

Ocho casos nuevos en la suite comercial. Pasaron 17 pruebas seleccionadas y después la regresión de 819/819 pruebas en 44 archivos, 13 controles POSIX, 79 escenarios y 60 comprobaciones visuales. Se completó la revisión interna del contrato. Sigue pendiente la revisión independiente. Sigue vigente el NO-GO de 3B y el entorno permanece en PREPARACION. Antes de modificar la política se requieren evidencia oficial literal, revisión independiente y autorización expresa. Ver [matriz y pruebas reproducibles](docs/auditoria/f10-2b-3b-3b-contrato-oauth-granular/preparacion-3c.md).

## 2026-12-20 · Recuperación de Windows y panel comercial en preparación

- Se sincronizó `main` con `recuperacion/2026-12-20-lumaes` en `b5e29a8` (`origin/main` en `b5e29a8`), verificando `git fsck` limpio y la conservación de los 11 checkpoints históricos.
- Se endureció [.gitignore](.gitignore) con exclusiones explícitas para artefactos de rescate, respaldos y secretos locales (`*.tar`, `*.bundle`, `*.box`, `*.crt`, `*.cer`, `admin.private.json`, `*.private.*`, `*KeyLumaes*`).
- Se actualizó la documentación operativa y arquitectónica (`AGENTS.md`, `README.md`, `CHANGELOG.md`, `docs/PROJECT_STATUS.md`, `docs/HANDOFF.md`, `docs/ROADMAP.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY.md`, `docs/TESTING.md`, `docs/TECH_STACK.md`, `docs/DEVELOPMENT.md`) distinguiendo el estado histórico previo al formateo de la realidad vigente en Windows/Docker (`lumaf12local`, `lumareg102` y `lumaes-manager` pendientes de reconstrucción, `lumaui102` activo).
- Se re-acreditaron en `lumaaudit155`, `lumaes-manager-test-f03` y contenedor `--tmpfs` sin red: `typecheck`, `lint`, **44/44 archivos y 811/811 pruebas Vitest** (`118.72 s`), **79/79** escenarios WireMock, `monitor.cjs` (`60` efectos sintéticos, `0` errores), **60/60** comprobaciones visuales (`f12-visual.cjs`, `results 60 0 52 0`), **13/13** controles POSIX (`verify-provision.test.cjs`), privilegios `f1371a.sql` (`t,f,f,f,f,f`), validación de ruta `/integracion/mercadolibre?vista=consumo` (`HTTP 200` y `0` desbordamiento en escritorio/móvil; `404` únicamente en recurso estático ausente como `favicon.ico`) y sondas `503 unavailable` (`/api/admin/api-usage`, `/api/admin/sales`).
- Se completó el pre-vuelo aislado del entorno comercial (Paso B sin aprovisionamiento ni secretos): construcción de `lumaescommercial:2a` (`sha256:2ca2b9f2...`), `13/13` controles POSIX aprobados sobre `lumaescommercial:2a`, descarga del digest fijado `cloudflare/cloudflared@sha256:4955524a...` con validación offline de `tunnel.yml` (`OK`), verificación completa de `compose --images` (`10` referencias), AST limpio (`0` errores) en `6/6` `scripts/commercial-*.ps1`, subred `10.247.145.0/24` libre y validación `compose` de perfiles `tunnel` y `egress`, manteniendo `0` contenedores/volúmenes/redes comerciales hasta decisión interactiva del propietario.
- Después del ensayo, el propietario aprovisionó la instalación nueva. Se verificó el respaldo cifrado, se recuperó el túnel comercial existente y el propietario confirmó el acceso al panel con Conectar deshabilitado.
- En Mercado Libre Developers, Productos → Autenticación y autorización → Lumaes Manager, el formulario impidió avanzar porque exige certificación del Developer Partner Program. No se envió la consulta ni se creó un ticket.

## 2026-12-18 · [F13.7.1A](docs/auditoria/f13-7-1a-monitor-consumo-api/resumen.md) *(cierre previo al formateo)*

- Monitor administrativo de consumo API de Mercado Libre en modo exclusivamente informativo (`Integración Mercado Libre → Consumo API`, `?vista=consumo`) sobre entorno privado sintético (`APP_ENV=testing`, `ML_MODE=disabled`, `lumaes_test`, `public."ApiUsageAudit"`).
- Extensión SQL aditiva `f1371a.sql` y aplicador `scripts/f1371a-extension.ps1` preservando las 18 migraciones Prisma y `f131.sql`/`f132.sql`: restricciones sintéticas, append-only para `lumaes_app` y rol de solo lectura `lumaes_audit_ro` (`privileges=t,f,f,f,f,f`).
- Clasificación sin doble contabilización (`component='egress_mediator' AND http_status IS NOT NULL`), preservación de `HTTP 200` seguido de rechazo local, 6 presets calendarios en `America/Mexico_City`, postura `PREPARACION`, leyenda explícita `Límite del proveedor: no acreditado`, 5 gráficas, historial paginado y 22 eventos sintéticos representativos en `frontend-data.cjs`.
- Regresión completa aprobada en `lumaaudit155` antes del formateo (`pnpm build`, `typecheck`, `lint`, `44/44` archivos y `811/811` pruebas Vitest excluyendo `verify-provision.test.cjs`, `79` escenarios, `14` escenarios Chromium OAuth, `60` comprobaciones visuales heredadas y pruebas `503`), más validación Chromium E2E y 5 capturas saneadas con `lumaescommercial` intacto; ZIP en `docs/auditoria/intercambio/f13-7-1a-monitor-consumo-api.zip`.

## 2026-12-17 · [F10.2B.3B.3B](docs/auditoria/f10-2b-3b-3b-contrato-oauth-granular/resumen.md)

- Investigación documental y arquitectónica completa (`NO-GO` documental) sobre el contrato real de permisos granulares de `Lumaes Manager` (`1932960715884204`) tras `F10.2B.3B.3A`.
- Confirmada ausencia de catálogo URN oficial publicado en portales MX/AR/BR de Mercado Libre Developers y suficiencia insuficiente en evidencia histórica local; evaluados `GET /applications/{APP_ID}`, matriz de 7 operaciones, estrategias arquitectónicas A/B/C (`scope-policy.cjs`, `scope-review.cjs`, `oauth.cjs`, `egress.cjs`, `guard_v3.sql`) y limitaciones diagnósticas (`rekey`, purga física, 7 días, HMAC no correlacionable).
- Redactada consulta técnica lista para Soporte de Mercado Libre Developers; estado comercial protegido intacto en `PREPARACION` (`lumaescommercial:f10-2b-3b-3a` sin desplegar, cero nuevas llamadas externas). Generado ZIP saneado `docs/auditoria/intercambio/f10-2b-3b-3b-contrato-oauth-granular.zip`.

## 2026-12-17 · [F10.2B.3B.3A](docs/auditoria/f10-2b-3b-3a-remediacion-scopes-granulares/resumen.md)

NO-GO para tercer consentimiento hasta acreditar permisos exactos y revocación del segundo grant. Inventario de diagnóstico cifrado sin tokens ni reanudación. Imagen 3B.3A sin desplegar. Vitest 800, históricos 79, Chromium 14 y POSIX 13 aprobados. Producción en PREPARACION, sin nueva llamada. F13.3 pausada.

## 2026-12-17 · [F10.2B.3B.3](docs/auditoria/f10-2b-3b-3-segundo-intento-oauth-real/resumen.md)

- Ejecución operativa controlada del segundo intento OAuth real sobre `lumaescommercial` con `lumaescommercial:f10-2b-3b-2a` (`sha256:a965c2422c786f3bcfd76d6b971e58cab1e8c08477fc68691272caa27f5896d4`) y superposición local `$env:LOCALAPPDATA\Lumaes-3B2A-override.yaml`.
- `POST /oauth/token` respondió HTTP `200` en `387 ms` (`egress_mediator`), pero `validateOAuthScopes` rechazó la respuesta con `scope_unexpected` (`length: 375` caracteres en log saneado de `api`, incompatible con lista cerrada `read`/`write`/`offline_access` frente a scopes granulares de Mercado Libre).
- Ventana `4bd17e7d-547a-4d5f-80f5-018b8da43246` cerrada (`consumed`, `token_calls=1`, `me_calls=0`), cero custodia local (`heldFlows=0`), `CloseAuthWindow` y `EgressDown` ejecutados conservando continuidad de `postgres`, `redis`, `receiver`, `proxy` y `connector`, conciliación en `api_audit` (`2` externas confirmadas acumuladas, `4` filas totales) y estado final `PREPARACION`.
- Entregables y ZIP saneado generados en [f10-2b-3b-3-segundo-intento-oauth-real](docs/auditoria/f10-2b-3b-3-segundo-intento-oauth-real/resumen.md) y `docs/auditoria/intercambio/f10-2b-3b-3-segundo-intento-oauth-real.zip`.

## 2026-12-17 · [F10.2B.3B.2A](docs/auditoria/f10-2b-3b-2a-remediacion-oauth-real/resumen.md)

GO técnico aislado. NO-GO comercial hasta confirmar revocación y nueva autorización. Validador acotado y auditoría separada. Vitest 792, históricos 79, Chromium 14, POSIX 13. Imagen corregida sin desplegar. PREPARACION, sin custodia comercial. F13.3 pausada.

## 2026-12-17 · [F10.2B.3B.2](docs/auditoria/f10-2b-3b-2-primera-autorizacion-real/resumen.md) · Primer intento de autorización OAuth real (DETENIDA por `scope_invalid` · `PREPARACION`)

- Ejecutados Bloques A (`COINCIDE` confirmado personalmente por el propietario), B (`InstallClientSecret` + `VerifyClientSecret` = `CLIENT_SECRET_OK`), C (`AddEgress` -> `EGRESS_PROVISIONED_OK`, `UPGRADE_V3_OK`, `EGRESS_FILES_OK`), D (`EgressUp` + recreación selectiva `api`/`web` sobre `sha256:e703a796...`) y F (`OpenAuthWindow 600s` `f7b6179f-f5bb-410d-ba22-26f40aa4658d`).
- En Bloque G, el propietario completó Access, MFA, `OWNER`, consentimiento real en Mercado Libre México, retorno (`/continue`) y `Confirmar canje`: `POST /oauth/token` obtuvo **`HTTP 200` real** (`445 ms`, `token_calls=1`), acreditando validez remota del `Client Secret`, App ID `1932960715884204`, PKCE y `code`; inmediatamente después `validateOAuthScopes` ([oauth.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/oauth.cjs)) rechazó la respuesta con `reason='scope_invalid'` sin llamar `/users/me` (`me_calls=0`) ni custodiar tokens (`held=0`). Además `public.api_audit` registró 2 filas para esa única llamada (`egress_mediator` y `oauth`).
- Siguiendo Secciones 26 y 27: no se modificó código ni se reintentó el flujo; se capturaron logs (`egress-1` y `api-1` vacíos) y BD `READ ONLY`, se ejecutaron `CloseAuthWindow` (`mode=PREPARACION`, `generation=1`, `stopped=false`, `heldFlows=0`) y `EgressDown` conservando `/keys/api/client`, `lumaescommercial_egresskey`, `postgres`, `redis`, `receiver`, `proxy`, `connector` y servicios del propietario (`rem.lumaes.store`) intactos. **Pendientes:** revocación manual por el propietario en Mercado Libre, remediación de `oauth.cjs` sometida a revisión de Codex, nueva vinculación exitosa y respaldo posterior con `held=1`. Entregables en `docs/auditoria/f10-2b-3b-2-primera-autorizacion-real/` y ZIP `docs/auditoria/intercambio/f10-2b-3b-2-primera-autorizacion-real.zip`.

## 2026-12-17 · [F10.2B.3B.1](docs/auditoria/f10-2b-3b-1-verificacion-operativa/resumen.md)

LISTO PARA AUTORIZACIÓN posterior del propietario. PREPARACION, generación 1, cero flujos y sin egreso. Imagen auditada disponible, sin desplegar. Pendiente confirmar personalmente el vendedor antes de 3B.2. Sin OAuth ni repetición de pruebas históricas. Usar la consulta corregida con api_audit.at.

## 2026-12-18 · F10.2B.3A.1 · Auditoría focalizada y correcciones previas a la primera autorización OAuth real (`GO` condicionado)

- Segunda revisión técnica ejecutada por Antigravity (ante indisponibilidad temporal de cuota de Codex; no constituye auditoría independiente de Codex) conservando intacto `checkpoint-f10-2b-prepublicacion-comercial` (`d663dafeca42dd5b4b6214a7779bf5c6a30de5d3`) y todos los avances posteriores.
- Correcciones de seguridad, concurrencia y custodia implementadas en [oauth.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/oauth.cjs), [egress.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/egress.cjs), [server.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/server.cjs), [admin.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/admin.cjs), [commercial-backup-wizard.ps1](file:///D:/Desarrollo/LumaesManager/scripts/commercial-backup-wizard.ps1) y [commercial-environment.test.ts](file:///D:/Desarrollo/LumaesManager/apps/api/test/commercial-environment.test.ts):
  - `oauth.cjs`: `validateOAuthScopes` compatible con `read`, `offline_access` y `write` opcional en cualquier orden (`offline_access read write`), exigencia de `refresh_token` (`refresh_token_missing`), cálculo dinámico de `expires_in`, persistencia resiliente a `held` ante expiración/`CloseAuthWindow` en vuelo sin debilitar `STOP`, y `revoke()` habilitado tras consumo de ventana y sobre `'exchanging'` estancados (`>30s`).
  - `egress.cjs`: validación estricta de las 6 llaves `/oauth/token`, `client_id` (`1932960715884204`) y `redirect_uri`, vinculación de un solo uso del `Bearer` en `GET /users/me` al `access_token` emitido (`token_binding_mismatch`), `try/catch` en `getGrant()` con `api_audit_fallback` sanitizado en `stderr`, `TLSv1.2`, timeout `3500 ms` y sanitización de caracteres de control.
  - `server.cjs`: `grantsByStateHash` multi-pestaña (`420s`), prioridad coherente `ORDER BY (status IN ('held','returned','exchanging')) DESC, updated DESC, created DESC` compatible con RBAC por columna del rol SQL `panel` (`schema.sql:143`, corrigiendo hallazgo crítico `F-C01` `42501` detectado en prueba viva Docker) y `/internal/oauth/revoke` posconsumo.
  - `admin.cjs`: deshabilitación transaccional del trigger `changes` en `rehydrate` (cero duplicados en `journal`), limpieza de `'exchanging' > 30s` a `'uncertain'` en `close-auth`, revocación de `auth_windows` en `stop`, validación de `access`/`expires` en `verify`/`rehydrate`.
- Reconstrucción de `lumaescommercial:2a` (`sha256:e703a7966c10d1726bb23140c13e1f7e1fb391ae58b853e381d67ca6f3181871`), `lumaaudit141:test` (`sha256:104a21338a8c75e18b162a08282db4385b7c983ed6135ca8d028c0e77ee39fd0`) y `lumaaudit141-browser:test` (`sha256:8c03da9d62c54c7f8db23d067ea41e5fa196d3c69b2a8fa3488a5ceffa`).
- Verificación posterior a la última edición: `pnpm build` (7/7), `prisma migrate status` (`18 migrations found`, `up to date`), `pnpm typecheck`, `pnpm lint`, `42/42` suites / `777/777` Vitest (`137.91s`), `79/79` escenarios históricos, `14/14` escenarios Chromium OAuth, `13/13` POSIX `verify-provision.test.cjs`, suite viva `b3a1synth`/`b3a1rec` (`RBAC 42501`, mTLS, carrera SQL, caída Redis/PG, respaldo/rehidratación `held=5` / `journalHeld=10`, volumen `egresskey` sin etiquetas `rc=0`, `EgressDown` y `EmergencyStop`). Entregables en `docs/auditoria/f10-2b-3a-1-auditoria-oauth-real/` y `docs/auditoria/intercambio/f10-2b-3a-1-auditoria-oauth-real.zip`. `lumaescommercial` permanece intacto en `PREPARACION`.

## 2026-12-17 · F10.2B.3A · Preparación final de primera autorización OAuth real (`PREPARACION`)

Se implementó y validó sintéticamente la infraestructura y controles finales previos a la primera autorización OAuth real sin instalar `Client Secret` real ni abrir `AUTORIZACION_PUNTUAL` en `lumaescommercial`: override Compose del mediador de egreso ([compose.commercial.egress.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.egress.yaml) y [compose.commercial.egress.windows.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.egress.windows.yaml)), aprovisionamiento aditivo `AddEgress` (`add-egress`, `check-egress`, `check-client`) en [provision.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/provision.cjs) y [commercial-provision.ps1](file:///D:/Desarrollo/LumaesManager/scripts/commercial-provision.ps1), esquema aditivo [guard_v3.sql](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/guard_v3.sql) (`auth_windows`, `consume_egress_call` `SECURITY DEFINER`, rol mínimo `egress_mediator`), soporte acotado `lab=false` con cierre normal no destructivo `CloseAuthWindow` (`close-auth`, conserva tokens `held` e identidad sin usar `EmergencyStop`) en [oauth.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/oauth.cjs), [egress.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/egress.cjs), [server.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/server.cjs), [admin.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/admin.cjs) y [commercial-control.ps1](file:///D:/Desarrollo/LumaesManager/scripts/commercial-control.ps1), aislamiento de secretos en [common.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/common.cjs) y sonda mTLS en [healthcheck.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/healthcheck.cjs). Regresión final aprobada (`42/42` Vitest · `774/774`, `79/79` escenarios, `13/13` POSIX, `14/14` Chromium OAuth, suite Docker aislada `b3asynth`/`b3arec` y `VerifyClosed` en `lumaescommercial` intacta en `PREPARACION` / `CLIENT_DEFERRED`). Ver `docs/auditoria/f10-2b-3a-preparacion-autorizacion-real/resumen.md`.

## 2026-12-17 · F10.2B.2B · Publicación controlada y validación externa concluidas (`PREPARACION`)

Se completó el despliegue privado y publicación controlada de `lumaescommercial` en Alternativa A (`ML_MODE=PREPARACION`, `CLIENT_DEFERRED`, `market_disabled`, cero operaciones comerciales reales): se corrigió [compose.commercial.tunnel.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.tunnel.yaml), [provision.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/provision.cjs) (`tunnel-id`) y [commercial-control.ps1](file:///D:/Desarrollo/LumaesManager/scripts/commercial-control.ps1) (`--profile prepare` + `${LUMAES_TUNNEL_ID}`) para iniciar `lumaescommercial-connector-1` con `4` enlaces QUIC (`dfw08`/`dfw06`/`qro02`, `~193.15 MiB` RAM totales entre `7` contenedores, `0` puertos publicados al host). Se validó DNS (`manager`/`api`), Cloudflare Access + Google Auth + TOTP MFA obligatorio en `manager.lumaes.store`, App Launcher para enrolamiento TOTP, Cache Bypass y WAF Rate Limit (`120 POST / 10 s`), confirmando desde navegador PC y teléfono móvil (datos celulares) el acceso `OWNER` a la vista `Preparación` con `Conectar` deshabilitado (`sessions=2`, `notices=0`, `flows=0`, `api_audit=0`), `api.lumaes.store` (`403` OAuth / `400` webhook inválido / `404` resto), `demo.lumaes.store` en `NXDOMAIN` y `rem.lumaes.store` + `27` servicios preexistentes intactos. Regresión integral post-cambio aprobada (`771/771` Vitest, `79/79` escenarios, `13/13` POSIX). **`F10.2B.3` y `F13.3` permanecen pausadas.** Ver `docs/auditoria/f10-2b-2b-publicacion-controlada/resumen.md`.

## 2026-12-17 · F10.2B.2B.2 · Primer respaldo comercial cifrado (concluida)

Se validó de extremo a extremo la cadena de respaldo y recuperación para Windows PowerShell 5.1 (`scripts/commercial-backup.ps1`, `scripts/respaldar-lumaes-comercial.bat`, `scripts/commercial-backup-wizard.ps1`, `infrastructure/commercial/admin.cjs`, `provision.cjs`, `scripts/commercial-control.ps1`, `scripts/commercial-provision.ps1`), conservando intacta la instalación viva `lumaescommercial` (`PREPARACION`, `STOP=false`, `GENERATION=1`, `CLIENT_DEFERRED`, `ZERO_ACTIVITY`). Correcciones implementadas: saneamiento de BOM UTF-8 (`\uFEFF`) en `readStdinJson()`, `DROP DATABASE IF EXISTS` de bases temporales `restore_*` en `verify`, metadatos `manifest` (`backup_version: 2`, `client_deferred`) en AES-256-GCM, helper `check-tunnel` sin `sh -c`, corrección de `VerifyClosed` (`--format '{{json .}}'`) y `--profile prepare` en `TunnelUp`, `$ErrorActionPreference = 'Continue'` seguro con `2>$null`, validación previa de escritura/espacio/rutas hermanas en `commercial-backup.ps1` y exclusión explícita de `verify-provision.test.cjs` (`--tmpfs`) en `package.json` y `scripts/frontend-testing.ps1`. El propietario generó y verificó el primer respaldo real (`lumaescommercial-prep-20261217-155000.box`, `1595` bytes en `D:\RespaldosLumaes` y `G:\Mi unidad\RespaldosLumaes`), confirmó custodia separada de la clave fuera de Google Drive/Papelera, creó el túnel `lumaes-commercial` con `InstallTunnelJson` + DNS `manager`/`api` y quedó levantado el Paso 4 interno (`6/6` servicios `healthy`, `0` puertos host, sonda TLS UID `65532` OK). Regresión completa aprobada (`771/771` Vitest, `79/79` escenarios, `13/13` POSIX y suite sintética). Pendiente de Cloudflare Access + MFA, Cache Bypass y WAF en `lumaes.store` previo a `TunnelUp`. Ver `docs/auditoria/f10-2b-2b-2-primer-respaldo-comercial/resumen.md`.

## 2026-12-17 · F10.2B.2B.1 · Recuperación del aprovisionamiento Windows

Se reemplazó stat entre shells por un verificador Node de solo lectura y se añadió VerifyProvision para Windows PowerShell 5.1. Ver docs/auditoria/f10-2b-2b-1-correccion-aprovisionamiento-windows/resumen.md.

## 2026-12-17 · Checkpoint F10.2B prepublicación comercial (`checkpoint-f10-2b-prepublicacion-comercial`)

Consolidación local del entorno comercial independiente (`infrastructure/commercial/*`, `infrastructure/docker/compose.commercial*.yaml`, `scripts/commercial-*`, `apps/api/test/commercial-environment.test.ts`, adaptadores `apps/web/lib/ml-integration.ts`) y auditorías `F10.2B.2` a `F10.2B.2B` conservando íntegramente `F13.1` y `F13.2` (`HEAD 69273a0f`), `18` migraciones Prisma, `f131.sql`/`f132.sql`, `ML_MODE=PREPARACION` y `market_disabled`. Consultar identificadores y evidencias posteriores al commit en `docs/auditoria/checkpoint-f10-2b-prepublicacion-comercial/`.

## 2026-12-17 · F10.2B.2B · Instalación local Windows y preparación controlada de publicación (estado parcial)

Se completó la preparación ejecutable de la Alternativa A en Windows 11 Pro / Docker Desktop sin publicar servicios externos ni iniciar OAuth real (`ML_MODE=PREPARACION`, `market_disabled`, volúmenes `lumaescommercial` vírgenes para credenciales reales del propietario): se corrigieron las cuotas independientes de `preserve()` en [schema.sql](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/schema.sql) y [guard_v2.sql](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/guard_v2.sql) (`missing-id <= 20 000`, `variant <= 45 000`, reserva canónica real `176.48 MiB`), se agregó soporte seguro de `Client Secret` diferido hasta `F10.2B.3` y exportación exclusiva de `proxy.crt`/`tunnel.json` (`65532:65532 0400`) en [provision.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/provision.cjs) y [common.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/common.cjs), se crearon los overrides [compose.commercial.windows.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.windows.yaml) y [compose.commercial.tunnel.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.tunnel.yaml) junto a los asistentes privados Windows (`scripts/commercial-{provision,backup,control,host-inventory,quota-test}.ps1`), se midió consumo/latencia en `lumb2aprivate` y se aprobó regresión completa (`42/42` Vitest / `771/771`, `79/79` escenarios, `60` visuales, `14/14` Chromium OAuth, `FULL_REHYDRATE_RECOVERY_AND_HEALTH_OK`). Pendiente de acciones presenciales del propietario en Cloudflare/DNS/energía y validación externa autorizada. Ver `docs/auditoria/f10-2b-2b-publicacion-controlada/resumen.md`.

## 2026-12-17 · F10.2B.2A.1 · Auditoría técnica y cierre de impedimentos de prepublicación

Se resolvió OAuth PKCE entre subdominios (`GET /auth/mercadolibre/prepare`, `__Host-flow`, `/integracion/mercadolibre/continue`, `Referrer-Policy: same-origin` en panel HTML, `accept` en proxy y `fetch` con CSP nonce; 14/14 escenarios aprobados en Headless Chromium real), se incorporó el mediador de egreso y auditoría API (`infrastructure/commercial/egress.cjs`, tabla `api_audit` y contratos `MlApiConsumptionSummary` en `apps/web/lib/ml-integration.ts`), se reforzó el receptor contra saturación `missing-id`/`variant` (`429`), `healthcheck.cjs` mTLS, recuperación integral `provision restore` / `rehydrate` y validación offline de `tunnel.yml`, manteniendo `PREPARACION`, `market_disabled` y cero operaciones reales. Ver `docs/auditoria/f10-2b-2a-1-auditoria-prepublicacion/resumen.md`.

## 2026-12-17 · F10.2B.2A · Implementación del entorno comercial

Se completó y endureció el entorno comercial aislado (`infrastructure/docker/compose.commercial.yaml`, `infrastructure/commercial/*`), custodia AES-256-GCM versionada (`v2.<kid>`), cuarentena OAuth/PKCE, receptor durable de notificaciones, proxy HTTPS con mTLS, roles SQL limitados, respaldo cifrado y presentación UI mínima (`apps/web/lib/ml-integration.ts`, `apps/api/test/commercial-environment.test.ts`), manteniendo `PREPARACION`, `market_disabled` y `0` operaciones reales. Ver `docs/auditoria/f10-2b-2a-implementacion-entorno-comercial/resumen.md`.

## 2026-12-17 · F10.2B.2 · Preparación comercial privada

Se añadió scripts/b2-trial.cjs para ensayo HTTPS privado con PostgreSQL y se documentaron publicación, custodia y controles de acceso. Ver docs/auditoria/f10-2b-2-preparacion-infraestructura-comercial/resumen.md.

## 2026-12-17 · F13.2 · Procesamiento autónomo de ventas sintéticas

Agente de ventas sintéticas, mediador privado, permisos explícitos, recibos transaccionales y extensión SQL versionada sobre las 18 migraciones existentes. Ver docs/auditoria/f13-2-procesamiento-autonomo-ventas/resumen.md.

## 2026-12-16 · F13.1 · Principal operativo privado

Sobre el checkpoint F12.6.1 en ebc11e8 se incorporó la identidad sales-reader para recuentos sintéticos con firma Ed25519, concesión OWNER versionada, revocación y recibos transaccionales. La extensión SQL de testing es explícita y conserva las 18 migraciones Prisma y el BAT. No ejecutar los arneses de fallo en una instalación compartida. La sesión humana no concede autoridad a una instancia de servicio.

Regresión completa de 737 pruebas y 79 simulaciones. Evidencia y límites en docs/auditoria/f13-1-principal-operativo-independiente/. F10.2B permanece bloqueada. F13.2 es una propuesta pendiente de autorización. Sin activación comercial ni ejecución autónoma permanente.

## 2026-12-16 · Candidato F12.6.1

Consolidación local de personalizaciones v15–18 y lanzador de Windows con Chrome. scripts/audit-f12-launch.ps1 prepara una copia desechable exclusiva y scripts/audit-f12-recovered.cjs valida lecturas administrativas tras recuperación. Mantener separado lumaf12local. La aceptación rápida no habilita comercio. F10.2B y F13 siguen pendientes. Consultar los resultados posteriores al commit en docs/auditoria/f12-6-1-checkpoint-frontend-personalizaciones cuando estén disponibles.

Las opciones 17 y 18 del BAT usan un evento nativo de WinForms para mostrar y ocultar la contraseña sin depender de la consola de PowerShell. Se comprobaron cuatro clics por ventana con cuentas ficticias. Cerrar y volver a abrir el BAT para cargar el cambio.

## Acceso de prueba en Chrome · 2026-12-15

El BAT usa Google Chrome con perfil aislado y certificado local. Abre Personalizaciones F12 con 10 y consulta su cuenta de prueba con 17 (3450). Para el entorno habitual usa 3 y 18 (3447). Son cuentas distintas. La ventana muestra los datos locales en modo de solo lectura. La cuenta se conserva al reiniciar. La sesión y la conexión simulada tienen vencimientos independientes.


## 2026-12-15 · Personalizaciones F12 en Windows

Usa scripts/actualizar-lumaes.bat, opción 9 para iniciar lumaf12local y 10 para abrir Edge en https://127.0.0.1:3450/login. La cuenta sintética está en .local/lumaf12local/admin.private.json. La opción 11 actualiza con respaldo, 12 cambia de generación con confirmación, 13–15 muestran estado, registros y validación, 16 detiene sin borrar. Si recibes 429 espera cinco minutos. Las opciones 1–8 siguen correspondiendo al entorno anterior. Consulta la [guía del propietario](docs/auditoria/f12-6a-lanzador-local-personalizaciones/guia-pruebas-propietario.md) y el [informe F12.6A](docs/auditoria/f12-6a-lanzador-local-personalizaciones/resumen.md). Suite final 724/724, 79 escenarios históricos y persistencia de 500 piezas en 86020. Auditoría 133 detenida. Sin nuevo checkpoint.

## 2026-12-15 · F12.6 · Preparación de personalizaciones

[Bandeja, liberaciones históricas y cuatro guías de integración](docs/auditoria/f12-6-preparacion-frontend-personalizaciones/resumen.md). Perfil privado f12 con 60 ventas. Suite 689/689, 79 escenarios y 60 comprobaciones de navegador. Sin cambios visuales ni migraciones. lumaaudit131 detenido. Cambios locales sin commit. Esperar autorización para otra fase.

## F12.5 · Consolidación local de F12

Candidato con las migraciones 15 a 18 y pruebas privadas de respuestas, custodia, instrucciones, suficiencia y trabajo sintético. Ejecutar scripts/audit-f12.ps1 en un clon limpio con bloque libre. La validación y el identificador final se documentan después del commit. No activar integración real ni avanzar de fase.

## F12.4 · 14 de diciembre de 2026

Revisión explícita de mensajes, aprobación, liberación, lotes, incidencias, reposiciones y verificación local sintética. Migración 18 aditiva para WorkEvent. [Informe](docs/auditoria/f12-4-aprobacion-preparacion-produccion/resumen.md).

## F12.3 · 14 de diciembre de 2026

Motor determinista de cobertura y suficiencia con requisitos explícitos por versión de regla, evaluación histórica y páginas de ordinales. Migración 17 aditiva. Se conserva la barrera de contacto. [Informe](docs/auditoria/f12-3-validacion-cobertura-suficiencia/resumen.md).

## F12.2 · 14 de diciembre de 2026

Se añaden revisiones cifradas por línea, grupos y excepciones, importación confirmada, acceso individual a mensajes y custodia versionada de testing. Migración 16 aditiva. Se conserva la barrera comercial. [Informe](docs/auditoria/f12-2-instrucciones-personalizacion-piezas/resumen.md).

## F12.1 · 14 de diciembre de 2026

Recepción privada de respuestas mediante SalesNotice y ReplyFlow. Migración 15, BuyerReply, ReplySource, ReplyAudit y operación replyPage. Revisión conservadora en F11. 597/597 pruebas, 79 escenarios y 100 ciclos concurrentes con 100 identidades únicas. lumaaudit126 detenido. Sin activación comercial. Ver docs/auditoria/f12-1-recepcion-respuestas-comprador/resumen.md para alcance y límites de custodia. F12.2 y F13 pendientes de autorización.


## F11.5.1 · 14 de diciembre de 2026

Candidato local de F11.5 y vistas v11–v14. Validación independiente y resultado de etiqueta en docs/auditoria/f11-5-1-checkpoint-frontend-automatizacion. Sin autorización comercial ni inicio de fases posteriores.


## F11.5 · Preparación para Antigravity

POST /api/admin/catalog incorpora productos paginados, plantillas locales, consulta por venta e indicadores filtrables. Migración aditiva 14. Vitest 548/548, laboratorio 79/79 y tres perfiles verificados en lumaaudit124, detenido. Sin cambios visuales ni autorización comercial. Para actualizar, opción 2 del BAT y opción 4 para carga explícita de muestras. Ver docs/auditoria/f11-5-preparacion-frontend-automatizacion/resumen.md y cuatro handoffs. Pendiente referencia v11, sin iniciar etapas posteriores.


## F11.4 · 13 de diciembre de 2026

Candidato local sobre fe19971. Consolida F10.2A.2 y F11.1–3, con trece migraciones y envío exclusivo de ensayo. La etiqueta depende de la reconstrucción independiente. Consultar el informe posterior en docs/auditoria/f11-4-checkpoint-automatizacion-personalizacion. Continúan bloqueadas las operaciones comerciales y las fases siguientes.


## F11.3 · 2026-12-13

[Despacho privado y recuperación](docs/auditoria/f11-3-envio-seguro-mensajes/resumen.md). Migración 13, suite completa de 520 pruebas, 79 escenarios históricos y 100 ciclos sin transmisiones duplicadas observadas. lumaaudit122 detenido. Sin operación comercial, cambios visuales ni checkpoint. F11.4 y F12 requieren autorización separada.

## F11.2 · 2026-12-13

[Decisiones y borradores locales](docs/auditoria/f11-2-motor-decisiones-personalizacion/resumen.md). Migración 12, suite final de 490 pruebas, 79 escenarios históricos y cien ciclos sin duplicados observados. lumaaudit121 detenido, oauthfake terminó con código 137. Sin escritura comercial ni automatización. Las fases siguientes requieren autorización.

## F11.1 · 2026-12-13

[Catálogo y reglas de personalización](docs/auditoria/f11-1-catalogo-reglas-personalizacion/resumen.md). Migración 11 aditiva, clasificación por variante, revisiones y evaluación local de órdenes. Pasaron 427 pruebas previas y 30 nuevas, 79 escenarios y los casos A–J. lumaaudit120 detenido. Sin conexión comercial, automatización ni cambios visuales. F11.2 y UI v11 pendientes de autorización.

## F10.2A.2 · 2026-12-13

[Estabilización privada](docs/auditoria/f10-2a-2-estabilizacion-comercial/resumen.md). OAuth entre sitios, protección SSR, cobertura temporal y corte en dos procesos validados. Pasaron 427 pruebas, 79 escenarios, 10 migraciones y 110 combinaciones de interfaz. lumaaudit119 detenido. Continúan bloqueados el alta y el transporte comerciales. F10.2B y F11 requieren autorización independiente.

## F10.2A.1 · 2026-12-13

[Candidato local](docs/CONSOLIDACION-F10-2A-1.md) con BFF privado, UI v07–v10 y lanzador Windows. Mantener el aislamiento de testing y el bloqueo comercial. Sin avance de fase.

## F10.2A · 2026-12-13

[Preparación frontend](docs/auditoria/f10-2a-preparacion-frontend/resumen.md) concluida en testing privado con cuatro consultas de lectura, 395 pruebas y 79 escenarios aprobados. [Arranque para Antigravity](docs/auditoria/f10-2a-preparacion-frontend/guia-entorno-antigravity.md). Backend en pausa. El diseño v07 queda pendiente de autorización. Sin conexión comercial ni cambios visuales.

## F10 · 2026-12-12

[Integración privada de monitoreo](docs/auditoria/f10-integracion-monitoreo/resumen.md). TLS, OAuth entre hosts, servicios y recuperación probados con contratos aislados. Pasaron 363 pruebas y 79 escenarios. Sin activación comercial ni migración adicional. R2 comercial sigue abierto. No avanzar sin autorización.


## F09 · 2026-12-12

[Procesamiento y sincronización de ventas](docs/auditoria/f09-procesamiento-sincronizacion-ventas/resumen.md) en contratos privados. Décima migración validada solo en laboratorio. Pasaron 327 pruebas y 79 escenarios. Sin ruta comercial ni automatización. R2 comercial sigue abierto. Esperar autorización para F10.


## F08 · 2026-12-12

[Adaptador Marketplace MLM](docs/auditoria/f08-adaptador-mercadolibre/resumen.md) con consultas controladas, OAuth y custodia separados. Migración 9 validada solo en laboratorio. Pasaron 285 pruebas y 79 escenarios. Tráfico comercial deshabilitado. Pendientes HTTPS entre subdominios, permisos, transporte autorizado y R2 comercial. Esperar autorización para F09.


## F07 · Recepción sintética

[Recepción durable y recuperación R2](docs/auditoria/f07-recepcion-durable-webhooks/resumen.md) solo en testing con overlay explícito. Octava migración validada en bases aisladas. UI v06 conservada. No usar /lab/events para recepción productiva. Quedan pendientes habilitación comercial, consolidación Git y autorización independiente de F08.


## F06 · 12 de diciembre de 2026

[Custodia cifrada y renovación](docs/auditoria/f06-custodia-renovacion-tokens/resumen.md) en testing con proveedor ficticio. Séptima migración validada en recursos aislados. La operación comercial continúa bloqueada. Conservar F05 y F06 pendientes de consolidación y no reutilizar el laboratorio para producción.


## F05 · 12 de diciembre de 2026

[OAuth con PKCE S256](docs/auditoria/f05-oauth-pkce/resumen.md) disponible exclusivamente en testing aislado con proveedor ficticio. Se mantiene la sesión Strict F04. Sin cuenta comercial, custodia ni activación del entorno habitual. Pendientes la aprobación independiente de DevCenter y la autorización de F06. Usar el overlay de pruebas indicado en el informe y conservar las restricciones F03.


## Alta de reglas y guías

Se integró el formulario Nueva regla con los endpoints de creación. La comprobación de cierre cubrió reglas mixtas y estándar, respuesta 409 ante duplicados y recuperación del PNG a través del BFF.

El laboratorio permite insertar guías PNG y reglas por publicación. El worker consulta las reglas persistidas junto con los ejemplos iniciales.


## Cierre de fase 4 · 29 de noviembre de 2026

Se cerró la integración de guías de grabado en el laboratorio. El detalle recupera una miniatura fallida incluso cuando el error ocurre durante la carga inicial. La recarga conserva los demás adjuntos y evita repetir el envío al comprador.

## Guías de grabado por publicación

Las solicitudes simuladas incluyen texto y guías PNG por publicación en un solo envío. Se incorporaron variantes sin grabado, pedidos con dos guías y estados de revisión ante guías ausentes o rechazadas.


## Solicitud automática de personalización

El worker procesa avisos de venta simulados y solicita instrucciones solo para los artículos personalizados. El escenario auto-mixto reproduce dos lapiceros y un posavasos con aviso duplicado.


## Pedidos de corridas del laboratorio

La bandeja y el tablero incluyen los pedidos principales de nuevas corridas web. Se verificaron B y G concurrentes, el filtro de incompletos, el detalle y sus conteos.


## Fase 4 · Integración local del taller

Se conectaron las pantallas del taller con las lecturas de NestJS y la ejecución de escenarios WireMock. Las operaciones de escritura usan una clave interna del laboratorio y el restablecimiento global exige confirmación.


## Actualización vigente · Fase 3

2026-11-28 · Fase 3. WireMock 3.13.2, adaptador aislado, receptor de notificaciones sintéticas, 74 escenarios, inspección de historial y colección Bruno. Sin cambios en el esquema de F2.


## 0.1.0 · 2026-11-28 · Infraestructura y base de datos
Monorepo pnpm, web de estado, API técnica, worker BullMQ, datos ficticios, migración inicial, pruebas y recuperación local. Se corrigieron permisos DDL, publicación en loopback y espera de la conexión de la cola. [Informe y operación](docs/FASE_2.md).

## 2026-11-28 · Flujo de trabajo con Git
El propietario publicó el primer commit y reservó para sí la publicación de cambios posteriores. Se actualizaron las instrucciones de trabajo y transferencia.

## 2026-11-28 · Arquitectura inicial · Fase 1
Primera entrega documental, sin versión semántica de aplicación. Se reservaron procesos, paquetes, infraestructura y pruebas. Se definieron requisitos, modelo lógico, estados, motivos de contacto, recuperación de trabajos, simulación y transferencia entre agentes.

Decisiones propuestas en [ADR](docs/decisions/ADR.md). Se distinguió el Node del host del runtime de Codex y se dejó pendiente la selección compatible con Prisma. El alcance de mensajería real sigue condicionado a permisos y restricciones por operación. La revisión inicial se recoge en [verificación](docs/handoff/VERIFICACION.md).

Contexto para la colaboración de Antigravity en el frontend: [guía de transferencia](docs/handoff/FRONTEND.md).


## F02 · 11 de diciembre de 2026

[Estabilización de BullMQ y reproducción local](docs/auditoria/f02-estabilizacion/resumen.md). Pasaron 53 pruebas, 79 escenarios y 300 ciclos en testing aislado. Revisión local pendiente de versionado. F03 no iniciada.
