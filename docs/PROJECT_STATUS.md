# Memoria operativa · 2026-11-28

## Identidad real validada en cuarentena (`663071879`, `held=1`, `PREPARACION`) · 2026-12-22

- **Decisiones vigentes:** **Identidad del vendedor `VALIDADA EN PRODUCCIÓN` (`663071879`)** · **Custodia cifrada `HELD RESTRINGIDA (capabilities=[])`** · **Entorno en `PREPARACION` / sin conexión comercial operativa activa** (`F10.2B.4` y `F13.3` siguen pausadas sin habilitar rutas operativas ni `refresh_token`).
- **Evidencia real verificada:** ventana `8fe90f31-8d43-462e-8769-c5ee217f8e6d` en `lumaescommercial:3c-close-03` (`attested-3b4`): `POST /oauth/token` HTTP `200` (`417 ms`) → `GET /users/me` HTTP `200` (`141 ms`) → `status='held'` (`kid='k1'`, `scope='IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED'`), acreditado con `scope-review.cjs --held` (`capabilities=[]`, `identityVerified=true`, `***1879`, `13/13` scopes empíricos) → `CloseAuthWindow` **`CLOSED_AND_RECONCILED`** (`heldFlows=1`, `rc=0`) → `EgressDown` (`rc=0`) → `VerifyClosed` (`7/7` contenedores, `0` puertos host).
- **Pendiente inmediato:** respaldo `.box` privado post-`held` (`held=1`) separado externamente de la llave, commit local documental y autorización posterior para evaluar mapeo de capacidades (`F10.2B.4`).

## `F10.2B.3B.4` diagnosticada y allowlist exacta `attested-3b4` preparada · 2026-12-22

- **Decisiones vigentes:** **Diagnóstico real `COMPLETADO`** · **Actualización `attested-3b4` `PREPARADA EN CÓDIGO E IMAGEN (:3c-close-03)`** · **Autorización comercial `NO-GO COMERCIAL`** (`lumaescommercial` sigue en `:3c-close-02`, `PREPARACION`, `7/7` contenedores, `0` puertos host, `egress` detenido).
- **Hallazgo empírico real (`POST /oauth/token` HTTP `200`, `0` `/users/me`, `0` tokens custodiados):** Mercado Libre devolvió **`13` scopes (`375` chars)**: `read`, `write`, `offline_access`, `6` `urn:global:admin:{info,oauth,users}:/{read-only,read-write}` y `4` `urn:ml:*` (`all:comunication`, `mktp:comunication`, `mktp:invoices`, `mktp:orders-shipments`). El rechazo `scope_unexpected` en `:3c-close-02` provino exactamente de los `6` `urn:global:admin:*`. Respaldo post-intento creado en `D:\RespaldosLumaes\lumaescommercial-prep-20261222-post-f10-2b-3b-4.box`. Ver [`f10-2b-3b-4-tercer-intento-oauth/resumen.md`](auditoria/f10-2b-3b-4-tercer-intento-oauth/resumen.md).
- **Preparación técnica verificada sin desplegar:** `-Action SetOwnerPassword`, `LUMAES_IDENTITY_REVIEW=attested-3b4` en [`scope-policy.cjs`](../infrastructure/commercial/scope-policy.cjs) (lista cerrada de los `13` literales + `capabilities=[]`), [`compose.commercial.attested-3b4.review.yaml`](../infrastructure/docker/compose.commercial.attested-3b4.review.yaml), imagen **`lumaescommercial:3c-close-03`** (`sha256:d1c3536d...`) y [`oauth-attested-3b4.test.ts`](../apps/api/test/oauth-attested-3b4.test.ts) aprobados (`13/13` POSIX, `22/22` Vitest + `17/17` portables Windows, `typecheck=0`, `lint=0`, `run-close-3c.ps1 -Fault None`).
- **Pendiente para un futuro 4to intento:** confirmación del propietario de revocación manual externa en Mercado Libre y autorización expresa para promover `:3c-close-03` + `OpenAuthWindow` con `compose.commercial.attested-3b4.review.yaml`.

## Etapa 2 completada y preparación operativa `F10.2B.3B.3C` lista · 2026-12-22

- **Decisiones vigentes:** **Recuperación e infraestructura comercial `LISTA EN PREPARACION` (`Etapa 1 + Etapa 2` completadas)** · **Autorización comercial `NO-GO COMERCIAL`** (`0` solicitudes a Mercado Libre; `F10.2B.3B.4` aún no autorizada).
- **Hitos completados sobre commit local `955a58b` (`main`, sin `push`):**
  1. `InstallClientSecret` privado y `VerifyClientSecret` aprobados (`CLIENT_SECRET_OK`) antes de `AddEgress`.
  2. `AddEgress` + `VerifyEgress` (`UPGRADE_V3_OK`, `auth_windows=0`, `egress_mediator`, `checksum=c16ZyAKV4zWe...`, `EGRESS_FILES_OK`, volumen `lumaescommercial_egresskey`).
  3. `EgressUp` con `@($close3c, $review3c)` (`Alternativa A` en `PREPARACION`), `VerifyClosed` (`8/8` contenedores, `0` puertos, simetría `LUMAES_IDENTITY_REVIEW=candidate-3c`), sonda mTLS `GET /__policy_status` (`candidate-3c`, `scopes-3c-v1`, `IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED`).
  4. Respaldo post-`AddEgress` verificado (`D:\RespaldosLumaes\lumaescommercial-prep-20261222-egress.box`, `2030` B, `schema=c16ZyAKV4zWe`) y copia externa en medios separados confirmada por el propietario (`H-07` cerrado).
  5. Cierre con **`EgressDown` → `VerifyClosed`** (`7` contenedores saludables: `api`, `connector`, `postgres`, `proxy`, `receiver`, `redis`, `web` en `lumaescommercial:3c-close-02`, `0` puertos host, `drain-status` `CLOSED_AND_RECONCILED`, `11` volúmenes intactos, `CLIENT_SECRET_OK`, `EGRESS_FILES_OK`).
- **Pendiente para iniciar ventana real (`F10.2B.3B.4`):** únicamente autorización expresa del propietario para abrir `AUTORIZACION_PUNTUAL`.

## Corrección de Seller ID y Etapa 1 completada (`F10.2B.3B.3C`) · 2026-12-22

- **Decisiones vigentes:** **Etapa 1 comercial `COMPLETADA` (`PREPARACION`)** · **Etapa 2 `PENDIENTE DE AUTORIZACIÓN`** · **Autorización comercial `NO-GO COMERCIAL`** (`0` llamadas a Mercado Libre; cuenta no vinculada; `F10.2B.3B.4` no iniciada).
- **Corrección implementada y verificada en laboratorio:** nueva imagen **`lumaescommercial:3c-close-02`** (`sha256:4d02c69b7fc2f66391fe2abe7fd20139819911f2a861691f1562af2d010ad2f3`, preservando `:3c-close-01` e imágenes previas), soporte atómico `set-seller`/`check-seller` (`provision.cjs`), `update-seller` (`server.cjs`/`admin.cjs`), `-Action UpdateSeller` (`commercial-provision.ps1`), bloqueo de `seller === '1932960715884204'`, `profiles: [egress]` en `compose.commercial.close-3c.yaml` e `identity-3c.yaml` (`HALLAZGO-OP-01`) y alineación `CT-03` (`compose.commercial.close-3c.yaml`). Verificados: `config --services` sin `egress`, `13/13` POSIX, `19/19` Vitest `3c` + `17/17` portables Windows, `typecheck=0`, `lint=0`, `run-close-3c.ps1 -Fault None` (`rc=0`) y laboratorio sintético `lumaessellerlab` (`6` contenedores sin `_default`).
- **Estado efectivo de `lumaescommercial`:** retirados únicamente el stub `lumaescommercial-egress-1` (`Exited 0`) y `lumaescommercial_default` (conservando `postgres-1` y los `10` volúmenes); ejecutado `UpdateSeller -SellerId '663071879'` (`installation.seller='663071879'`, `app='1932960715884204'`, `mode='PREPARACION'`, `gen=1`, `flows=0`, `panel_sessions=1`, `journal` `rekey/seller_updated`); completados **`Up` (`rc=0`) → `VerifyClosed` (`rc=0`) → `TunnelUp` (`rc=0`) → `VerifyClosed` (`rc=0`)** con `7` contenedores activos (`postgres`, `redis`, `api`, `web`, `proxy`, `receiver` en `:3c-close-02` + `connector`), `0` puertos publicados y sin `egresskey`.
- **Pendiente inmediato:** respaldo `.box` nuevo privado (el del `20261221-recup` conserva el Seller anterior) + resguardo externo separado de la clave y autorización expresa para Etapa 2 (`InstallClientSecret`, `AddEgress`, `EgressUp` con `@($close3c, $review3c)`, respaldo post-`AddEgress` y `EgressDown`). *(Cambios posteriores a `110c427` aún sin nuevo commit local ni `push`).*

## Reanudación de recuperación comercial y preparación operativa `F10.2B.3B.3C` (parcial) · 2026-12-21

- **Decisiones de cierre ([`preparacion-operativa-definitiva/resumen.md`](auditoria/f10-2b-3b-3c-desbloqueo-oauth/preparacion-operativa-definitiva/resumen.md)):** **Recuperación de infraestructura `PARCIAL`** · **Preparación 3er intento `BLOQUEADA`** · **Autorización comercial `NO-GO COMERCIAL`** (`0` llamadas a Mercado Libre; cuenta no vinculada; `F10.2B.3B.4` no iniciada).
- **Avances ejecutados en Etapa 1:** confirmados `H-07` (`1`/`2`) y autorización `1`–`5`; generado commit local `110c4276b17b1087a5c5a6d20b6079addfa19112` en `main` sin `push`; recuperado `lumaescommercial-postgres-1` (`4dd66e233a81...`, WAL limpio, `PREPARACION`, `gen=1`, `0` flows/tokens, `auth_windows=false`, `Client Secret` diferido) y `drain-status` pre-Egress (`CLOSED_AND_RECONCILED`, `rc=0`); creado y verificado respaldo sustituto `lumaescommercial-prep-20261221-recup.box` (`1881` B, clave en `KeyLumaesManager-20261221.txt`, quedando `20261220-123135.box` marcado no verificable por clave extraviada); promovidos `api`/`web`/`proxy`/`receiver` a `lumaescommercial:3c-close-01` (`sha256:05f0b7...`, saludables junto a `postgres`/`redis`, `VerifyClosed rc=0`).
- **Punto de detención (`HALLAZGO-OP-01`):** `commercial-control.ps1 -Action Up` devolvió `rc=1` porque `compose.commercial.close-3c.yaml` declara `services.egress` sin `profiles: [egress]`, creando un stub huérfano `lumaescommercial-egress-1` (`Exited 0`) en red `lumaescommercial_default`. Se detuvo antes de `TunnelUp` (`connector-1` en `Exited 255`) y Etapa 2 (`Client Secret`, `AddEgress`, `Alternativa A`). Expediente en [`f10-2b-3b-3c-preparacion-operativa-definitiva.zip`](auditoria/intercambio/f10-2b-3b-3c-preparacion-operativa-definitiva.zip).

## Auditoría independiente del cierre transaccional y conciliación OAuth (`F10.2B.3B.3C`) · 2026-12-21

- **Decisiones independientes de cierre ([`auditoria-independiente/resumen.md`](auditoria/f10-2b-3b-3c-desbloqueo-oauth/correccion-cierre-transaccional/auditoria-independiente/resumen.md)):** **Auditoría técnica `APROBADA CON OBSERVACIONES`** · **Continuidad operativa `LISTA PARA RECUPERACIÓN OPERATIVA CON AUTORIZACIÓN`** · **Autorización comercial `NO-GO COMERCIAL`**. Cero cambios funcionales al código comercial ni despliegue sobre producción.
- **Evidencia ejecutada por Antigravity:** verificada imagen **`lumaescommercial:3c-close-01`** (`sha256:05f0b7d4399953b14aa372733c256d5ec937535cd7eefb550b5016b67eeb9cde`, `14/14` SHA-256) y composición [`compose.commercial.close-3c.yaml`](../infrastructure/docker/compose.commercial.close-3c.yaml); aprobados **`7/7` recorridos `scripts/run-close-3c.ps1`** (`None`, `Operators`, `api`, `egress`, `Stop`, `Expiry`, `Persistence`; `REHYDRATED_CLOSED_3_LINKS`), **`10/10` sondas PostgreSQL 18**, **`4/4` sondas PowerShell 5.1** (`Mutex`, `AbandonedMutexException`, `Read-DrainReport`, `EgressDown` tras `STOP`) y **`18/18` Vitest focalizadas** (`4` nuevas en [`oauth-close-audit-3c.test.ts`](../apps/api/test/oauth-close-audit-3c.test.ts), `typecheck=0`, `lint=0`; heredadas `823` en `44` archivos, `79` WireMock, `13` POSIX y `60` visuales).
- **Observaciones y estado comercial protegido:** documentados `HALLAZGO-CT-01`..`04` sin romper fail-closed. `lumaescommercial` permanece detenido sin intervención (`7` `Exited (255)`, `10` volúmenes, sin `egresskey`, `:2a` intacta, `0` solicitudes externas); `H-07` sigue parcial pendiente de confirmar separación externa y verificar respaldo del `20-dic` al recuperar. Paquete en [`f10-2b-3b-3c-auditoria-cierre-transaccional.zip`](auditoria/intercambio/f10-2b-3b-3c-auditoria-cierre-transaccional.zip).

## F10.2B.3B.3C · Cierre transaccional · 2026-12-21

[Corrección focalizada](auditoria/f10-2b-3b-3c-desbloqueo-oauth/correccion-cierre-transaccional/resumen.md). Se bloquean transiciones Docker ante conciliación pendiente por ventana y flujo. 837 pruebas Vitest y siete recorridos adicionales. Aprobada con observaciones en laboratorio. Operación bloqueada, H-07 y revisión independiente pendientes. NO-GO comercial. Instalación detenida, sin vinculación acreditada.

## Recuperación comercial y preparación operativa · Verificación previa detenida en compuertas · 2026-12-21

- **Estado efectivo al cierre ([`preparacion-operativa/resumen.md`](auditoria/f10-2b-3b-3c-desbloqueo-oauth/preparacion-operativa/resumen.md)):** **Recuperación de infraestructura `BLOQUEADA`** · **Preparación 3er intento `BLOQUEADA`** · **Autorización comercial `NO-GO COMERCIAL`**. Mercado Libre **no** está vinculado, `F10.2B.3B.4` **no** ha comenzado y `lumaescommercial` permanece sin intervención (`7` contenedores `Exited (255)` desde `2026-12-21T14:22:44Z`, `10` volúmenes intactos, sin `egresskey`, contenedores en `:2a`).
- **Compuertas pendientes que detuvieron la recuperación:** confirmación privada de custodia externa **`H-07`** y autorización expresa del propietario (`Sección 4`, operaciones `1`–`7`). Adicionalmente, la verificación de la Sección 9 acreditó un riesgo residual de recreación/detención prematura en `CloseAuthWindow`/`EgressDown` (`scripts/commercial-control.ps1`) si `inFlightExchanging > 0` supera `10` s, bloqueando cualquier futura promoción a `AUTORIZACION_PUNTUAL` hasta su remediación especificada.
- **Verificado sin mutación en esta sesión:** `D:` desbloqueado (`890.21 GB`), `lumaui102` sano, `lumaaudit155` detenido, `14/14` SHA-256 de `lumaescommercial:3c-identity-remediacion-02` (`sha256:78ed5010...`) coincidentes con el árbol local, composición en seco `$id3c`/`$rev3c` coherente, `11/11` checkpoints Git preservados sobre `49421b6` sin secretos rastreados.

## Remediación final previa a la preparación operativa OAuth F10.2B.3B.3C · 2026-12-21

Estado cerrado en [`remediacion-final/resumen.md`](auditoria/f10-2b-3b-3c-desbloqueo-oauth/remediacion-final/resumen.md) dentro de `F10.2B.3B.3C` sin promoción a producción ni nuevo consentimiento real:

- **Decisiones independientes de cierre:** **Remediación técnica `APROBADA`** · **Preparación operativa `LISTA CON CONDICIONES`** · **Autorización comercial `NO-GO COMERCIAL`**.
- **Correcciones implementadas (`HALLAZGO-01`–`08`):** coherencia total Compose en `lumaescommercial:3c-identity-remediacion-02` (`sha256:78ed5010...`) + guardas `-AllowLegacy2A`/`-ExtraComposeFiles` en scripts `.ps1`; simetría mTLS `GET /__policy_status` + `requirePolicySync` pre-presupuesto SQL y overlay separado `compose.commercial.identity-3c.review.yaml`; rechazo determinístico HTTP 200 en `oauth.cjs` con diagnóstico cifrado conservado; parser JSON estricto contra claves duplicadas/Unicode (`common.cjs:parseStrictJson`); diagnóstico `variants` y métricas `summary()` ampliadas manteniendo invariable la elegibilidad OAuth; CLI privado `scope-review.cjs --held`; contadores conciliados en `admin.cjs close-auth` sin `EmergencyStop` automático y timeouts coherentes (`8000`/`17000`/`18500`/`20000` ms).
- **Verificación ejecutada tras el último cambio:** `pnpm.cmd build` (`0`), `typecheck` (`0`), `lint` (`0`), **`46/46` archivos / `837/837` pruebas Vitest** en Linux `lumaaudit155`, **`79/79` escenarios WireMock**, **`13/13` POSIX** en `:3c-identity-remediacion-02`, y laboratorio multi-contenedor mTLS completo + `verify-identity-3c.cjs` + `scope-review --held` + `Rehydrate` (`stopped=true`, `DESHABILITADO`); **`60/60` visuales generales heredados**.
- **Estado comercial y pendientes:** `lumaescommercial` permanece detenido e intacto (`7` contenedores `Exited (255)`, `10` volúmenes, sin `egresskey` ni `Client Secret`); `lumaui102` activo (`ML_MODE=disabled`), `lumaaudit155` detenido limpio; permanecen pendientes confirmación de custodia externa `H-07`, recuperación controlada de `lumaescommercial` (`HALLAZGO-09`) y elección de Alternativa A/B antes de autorizar cualquier ventana.

## Auditoría independiente de implementación candidata OAuth F10.2B.3B.3C · 2026-12-21

Revisión independiente completa en [`auditoria-independiente/`](auditoria/f10-2b-3b-3c-desbloqueo-oauth/auditoria-independiente/resumen.md) sin tocar código comercial ni arrancar `lumaescommercial`: **Auditoría técnica `APROBADA CON OBSERVACIONES`** · **Preparación 3er intento `LISTA CON CONDICIONES`** · **Autorización comercial `NO-GO COMERCIAL`**. Acreditados en laboratorio mTLS entre contenedores independientes (`server.cjs` role=`egress` + `egress-proc` ↔ `api`), carreras PostgreSQL (`STOP` bloquea custodia vs `close-auth` `<30s`), bloqueo de `rekey`, `Rehydrate` completo (`stopped=true`, `DESHABILITADO`, `heldCount=4`), `typecheck`/`lint` (`0`), `13/13` POSIX y `112/112` en `4` archivos Vitest afectados (`lumaaudit155`). Impedimentos antes de promover/consentir: corregir `compose.commercial.identity-3c.yaml` para actualizar `migrate` desde `:2a` (`HALLAZGO-01`), exigir paridad de `LUMAES_IDENTITY_REVIEW` entre `api` y `egress` (`HALLAZGO-02`), recuperar limpiamente `lumaescommercial` (`Exited 255` simultáneo `14:22:44Z`) y confirmar `H-07`.

## F10.2B.3B.3C · Candidata de identidad restringida · 2026-12-21

[Informe y evidencias](auditoria/f10-2b-3b-3c-desbloqueo-oauth/resumen.md). GO condicionado solo en laboratorio. Se validaron 831 pruebas y el recorrido 1+1 con Backup y Verify cerrados. La excepción está desactivada por defecto. Solo una revisión independiente y autorización expresa permitirían sustituir la exigencia de conocer cada scope antes de identificar al vendedor. Se conserva el NO-GO comercial. Se observaron siete contenedores comerciales detenidos, sin intervención.

## Remediación de hallazgos de la auditoría independiente F10.2B.3B.3C · 2026-12-20

Remediación completada en [`remediacion-auditoria-3c/`](auditoria/f10-2b-3b-3b-contrato-oauth-granular/remediacion-auditoria-3c/resumen.md) sin ampliar la allowlist OAuth, sin activar producción ni tocar `lumaescommercial` (`running(7)` en `PREPARACION`): **Decisión técnica `APROBADA CON OBSERVACIONES`** · **Decisión comercial `NO-GO COMERCIAL`** (`F10.2B.3B.3C` **permanece no concluida funcionalmente**). Quedan `827/827` pruebas Vitest aprobadas en `45` archivos (`lumaaudit155`), `79/79` escenarios WireMock, `monitor.cjs` (`errors: 0`), `13/13` POSIX en imagen separada `lumaescommercial:f10-2b-3b-3c-remediacion` y recuperación sintética verificada; `H-06` (`connection.ts`) permanece diferido por contrato y `H-07` (custodia externa `.box` + llaves) pendiente de ejecución privada del propietario.

## Auditoría independiente de preparación sintética F10.2B.3B.3C · 2026-12-20

Revisión independiente completada sobre `49421b6` sin modificar código comercial ni política OAuth (`scope-policy.cjs` mantiene idéntico SHA-256 en repo e imagen `lumaescommercial-api-1`): **Decisión técnica `APROBADA CON OBSERVACIONES`** · **Decisión comercial `NO-GO COMERCIAL`** (`F10.2B.3B.3C` **permanece no concluida funcionalmente y bloqueada**).

- **Cobertura y pruebas ejecutadas:** agregadas `6` pruebas negativas independientes en testing ([`oauth-granular-audit-3c.test.ts`](../apps/api/test/oauth-granular-audit-3c.test.ts)); en `lumaaudit155` pasaron **`6/6` archivos afectados y `213/213` pruebas** (`48/48` en `commercial-environment.test.ts` + `6/6` nuevas + `oauth`, `market`, `vault`, `network`) y sonda SQL `scope-review.cjs` (`ROLLBACK`), más `typecheck` (`0`) y `lint` (`0`) en host. Las restantes `612` pruebas (`39` archivos), `79` escenarios, `60` visuales y `13` POSIX se conservan heredados al no modificarse código funcional.
- **Hallazgos principales (`H-01`–`H-08`):** comando PowerShell corrupto en `preparacion-3c.md:24-25` y omisión del requisito POSIX en Windows (`3/48` fallos por `process.getuid` sin filtro `-t`); exclusión parcial `s.includes(v)` vulnerable a fragmentos de secretos en `scope-policy.cjs:59`; ceguera de `shape` fuera de `3` segmentos y asimetría `urn:mp:` en `summary()`; `rekey` que no recifra `flows.scope`; discrepancia en título del test `3A.1` (`L699` vs `L745`); incompatibilidad de `/` en `apps/api/src/market/connection.ts`; y llaves/túnel en `C:\Users\Conkers\.lumaes-custodia\` pendientes de copia externa cifrada.
- **Estado protegido intacto:** `lumaescommercial` en `PREPARACION` (`7/7` contenedores, `0` puertos, `Client Secret` diferido, sin `egress`, `4` conexiones QUIC); sin ticket en ML Developers (bloqueado por requisito de *Developer Partner Program*). Expediente en [auditoría independiente 3C](auditoria/f10-2b-3b-3b-contrato-oauth-granular/auditoria-independiente-3c/resumen.md) y ZIP `docs/auditoria/intercambio/f10-2b-3b-3c-auditoria-independiente.zip`.

## Preparación sintética de F10.2B.3B.3C · 2026-12-20

Ocho casos nuevos en la suite comercial. Pasaron 17 pruebas seleccionadas y después la regresión de 819/819 pruebas en 44 archivos, 13 controles POSIX, 79 escenarios y 60 comprobaciones visuales. Se completó la revisión interna del contrato. Sigue pendiente la revisión independiente. Sigue vigente el NO-GO de 3B y el entorno permanece en PREPARACION. Antes de modificar la política se requieren evidencia oficial literal, revisión independiente y autorización expresa. Ver [matriz y pruebas reproducibles](auditoria/f10-2b-3b-3b-contrato-oauth-granular/preparacion-3c.md).

## 2026-12-20 · Recuperación de Windows y panel comercial en preparación

Se completó el diagnóstico de continuidad y la normalización inicial tras la reinstalación de Windows (`main` y `recuperacion/2026-12-20-lumaes` sincronizadas en `b5e29a8`, `origin/main` en `b5e29a8`, `git fsck` limpio, checkpoint `checkpoint-f10-2b-prepublicacion-comercial` en `d663daf` intacto). Se endureció [.gitignore](../.gitignore) (`*.tar`, `*.bundle`, `*.box`, `*.crt`, `*.cer`, `admin.private.json`, `*.private.*`, `*KeyLumaes*`) y se actualizó la documentación base desactualizada (`AGENTS.md`, `README.md`, `ROADMAP.md`, `ARCHITECTURE.md`, `SECURITY.md`, `TESTING.md`, `TECH_STACK.md`, `DEVELOPMENT.md`).

- **Entornos privados de testing (`ML_MODE=disabled`):** `lumaui102` activo (`127.0.0.1:3447`) con `18` migraciones Prisma, `f1371a.sql` aplicada (`22` eventos en `ApiUsageAudit`, rol `lumaes_audit_ro`) y `54` pedidos sintéticos. `lumaaudit155` y `lumaes-manager-test-f03` recuperados y detenidos limpiamente conservando sus volúmenes. `lumaf12local`, `lumareg102` y `lumaes-manager` conservan configuración/respaldos en disco pero requieren reconstrucción Docker. Desbloquear `D:` antes de iniciar Docker Desktop y usar `pnpm.cmd` en PowerShell 5.1 cuando `ExecutionPolicy` esté `Undefined` (`pwsh.exe` no está instalado).
- **Verificación ejecutada tras el formateo (`lumaaudit155`, `lumaes-manager-test-f03` y `--tmpfs`):** `build`, `typecheck` (`0`), `lint` (`0`), **44/44 archivos y 811/811 pruebas Vitest** (`118.72 s`), **79/79** escenarios WireMock, `monitor.cjs` (`60` efectos sintéticos, `0` errores, OAuth entre sitios y recuperación), **60/60** comprobaciones visuales (`f12-visual.cjs`: `results 60 0 52 0`), **13/13** controles POSIX (`verify-provision.test.cjs` en `--tmpfs` sin red), privilegios SQL `f1371a.sql` (`t,f,f,f,f,f`), validación de ruta `/integracion/mercadolibre?vista=consumo` (`/api/admin/api-usage` HTTP `200`, `Límite del proveedor: no acreditado`, `0` desbordamiento en `1366x768` y `390x844`; aviso `404` de consola únicamente por ausencia de recurso estático como `favicon.ico`) y sondas `503 unavailable` en `/api/admin/api-usage` y `/api/admin/sales`.
- El entorno comercial `lumaescommercial` funciona en `PREPARACION` con siete contenedores, sin puertos publicados en Windows, sin autorización vinculada y con el Client Secret diferido. El propietario confirmó el acceso al [Panel comercial](https://manager.lumaes.store/integracion/mercadolibre) y el botón Conectar deshabilitado. El túnel existente registró cuatro conexiones. El respaldo nuevo es de formato 2 y generación 1. No se rehidrató el del 17.
- En Mercado Libre Developers, Productos → Autenticación y autorización → Lumaes Manager, el formulario impidió avanzar porque exige certificación del Developer Partner Program. No se envió la consulta ni se creó un ticket. Confirmar con Mercado Libre un canal habilitado para esta aplicación y enviar la [consulta técnica](auditoria/f10-2b-3b-3b-contrato-oauth-granular/consulta-soporte-mercadolibre.md). No repetir el consentimiento ni modificar la política de permisos.
- El propietario confirmó la revocación anterior. Mantener `F10.2B.3B.3B` en **NO-GO** y bloqueadas `F10.2B.3B.3C`, `F10.2B.3B.4`, `F10.2B.4` y `F13.3` hasta confirmar los permisos granulares con evidencia oficial y obtener autorización expresa.
- Las dos claves quedaron fuera del repositorio, en C con acceso exclusivo del propietario. El respaldo cifrado del 20 de diciembre se verificó al crearlo y desde disco. Se conservan la copia histórica del 17 y el bundle Git. Se retiró el TAR temporal. Falta guardar las claves fuera del equipo en un medio cifrado separado. Suspensión e hibernación en corriente alterna configuradas en cero.

## 2026-12-18 · [F13.7.1A](auditoria/f13-7-1a-monitor-consumo-api/resumen.md) *(estado histórico previo al formateo)*

- **Monitor informativo concluido en ambiente sintético (`F13.7.1A`):** Implementada la pestaña `Consumo API` (`/integracion/mercadolibre?vista=consumo`), BFF `GET`-only `/api/admin/api-usage`, endpoint `/admin/api-usage`, rol SQL de solo lectura `lumaes_audit_ro` y tabla `public."ApiUsageAudit"` (`f1371a.sql`) sin tocar migraciones Prisma (`18`) ni la base comercial `quarantine`.
- **Verificación previa al formateo:** `build`, `typecheck`, `lint`, **44/44 archivos Vitest (`811/811` pruebas)**, `79` escenarios, `14` escenarios OAuth Chromium, `60` validaciones visuales heredadas y probes `503` aprobados tras el último edit en `lumaaudit155`; capturas saneadas generadas y `lumaaudit155` detenido limpiamente.
- **Estado histórico previo al formateo de `lumaescommercial`:** Conservaba `PREPARACION`, generación `1`, `stopped = false`, `2` flujos `rejected`, `0` `held`, `4` filas históricas en `public.api_audit` (`2` externas confirmadas), `CLIENT_SECRET_OK`, `EGRESS_FILES_OK`, 7 servicios activos sin puertos publicados y bloqueo OAuth granular de `F10.2B.3B.3B` vigente (`F13.3` pausada).

## 2026-12-17 · [F10.2B.3B.3B](auditoria/f10-2b-3b-3b-contrato-oauth-granular/resumen.md)

**Decisión: NO-GO** por falta de evidencia oficial o local que acredite la correspondencia exacta de permisos granulares para `1932960715884204`. Documentados vacíos de portales ML (MX/AR/BR), evaluación de `GET /applications/{APP_ID}`, matriz documental de operaciones, comparativa arquitectónica A/B/C (`scope-policy.cjs`, `oauth.cjs`, `egress.cjs`, `guard_v3.sql`), riesgos del diagnóstico cifrado (`rekey`, purga física, gramática `shape`) y cuestionario preparado para Soporte ML Developers. Instalación comercial intacta en `PREPARACION`, `generation = 1`, `stopped = false`, cero puertos, `2` `rejected`, `0` `held`, `4` filas `api_audit` (`2` HTTP `200` externas), `lumaescommercial:f10-2b-3b-3a` (`sha256:c02c93f4...`) sin desplegar. **`F10.2B.3B.4`, `F10.2B.4` y `F13.3` bloqueadas.**

## 2026-12-17 · [F10.2B.3B.3A](auditoria/f10-2b-3b-3a-remediacion-scopes-granulares/resumen.md)

NO-GO para tercer consentimiento hasta acreditar permisos exactos y revocación del segundo grant. Inventario de diagnóstico cifrado sin tokens ni reanudación. Imagen 3B.3A sin desplegar. Vitest 800, históricos 79, Chromium 14 y POSIX 13 aprobados. Producción en PREPARACION, sin nueva llamada. F13.3 pausada.

## 2026-12-17 · [F10.2B.3B.3](auditoria/f10-2b-3b-3-segundo-intento-oauth-real/resumen.md)

**Estado: NO-GO / BLOQUEADO por `scope_unexpected` (`PREPARACION` restaurada).** Segundo intento controlado ejecutado tras confirmación de revocación previa del propietario, despliegue selectivo de `lumaescommercial:f10-2b-3b-2a` (`sha256:a965c242...`) con superposición `$env:LOCALAPPDATA\Lumaes-3B2A-override.yaml` y apertura de ventana `4bd17e7d-547a-4d5f-80f5-018b8da43246` (`600 s`). `POST /oauth/token` recibió HTTP `200` (`387 ms` en `egress_mediator`, `439 ms` en `oauth_internal`), pero `validateOAuthScopes` rechazó el payload como `scope_unexpected` (`length: 375` en log saneado de `api`, `me_calls=0`, `heldFlows=0`). Se ejecutaron `CloseAuthWindow` y `EgressDown` conservando intactos `postgres`, `redis`, `receiver`, `proxy`, `connector` y `rem.lumaes.store` (`api` y `web` permanecen en `f10-2b-3b-2a`), cero custodia local y `api_audit` conciliado (`2` externas confirmadas acumuladas, `4` filas totales). Pendiente revocación externa por el propietario y remediación independiente por Codex. `F10.2B.4` y `F13.3` continúan bloqueadas.

## 2026-12-17 · [F10.2B.3B.2A](auditoria/f10-2b-3b-2a-remediacion-oauth-real/resumen.md)

GO técnico aislado. NO-GO comercial hasta confirmar revocación y nueva autorización. Validador acotado y auditoría separada. Vitest 792, históricos 79, Chromium 14, POSIX 13. Imagen corregida sin desplegar. PREPARACION, sin custodia comercial. F13.3 pausada.

## 2026-12-17 · [F10.2B.3B.2](auditoria/f10-2b-3b-2-primera-autorizacion-real/resumen.md) · Intento OAuth real detenido por `scope_invalid` (estado seguro en `PREPARACION`)

**Actividad DETENIDA (no concluida):** Bloques A–D y F ejecutados con éxito (`COINCIDE` del propietario, `CLIENT_SECRET_OK`, `AddEgress`/`UPGRADE_V3_OK`/`EGRESS_FILES_OK`, `api`/`web`/`egress` en `sha256:e703a7966c10d1726bb23140c13e1f7e1fb391ae58b853e381d67ca6f3181871`, `OpenAuthWindow` `600 s`). En Bloque G, `POST /oauth/token` recibió **`HTTP 200` real** (`445 ms`), pero `validateOAuthScopes` (`oauth.cjs`) rechazó localmente con `scope_invalid` (`me_calls=0`, `held=0`, `flows=1 rejected`, `permissions=1` ticket interno, `notices=0`, `api_audit=2` filas duplicadas `egress_mediator`/`oauth` para 1 llamada). Tras capturar logs y SQL `READ ONLY`, se ejecutaron `CloseAuthWindow` y `EgressDown` devolviendo `lumaescommercial` a `PREPARACION` (`generation=1`, `stopped=false`, `0` puertos publicados), manteniendo intactos `postgres`, `redis`, `receiver`, `proxy`, `connector` y `rem.lumaes.store`. **Pendiente:** revocación manual por el propietario en Mercado Libre, remediación en `oauth.cjs` sometida a revisión independiente de Codex, reintento posterior y respaldo con `held=1`. **`F10.2B.4` y `F13.3` permanecen bloqueadas.**

## 2026-12-17 · [F10.2B.3B.1](auditoria/f10-2b-3b-1-verificacion-operativa/resumen.md)

LISTO PARA AUTORIZACIÓN posterior del propietario. PREPARACION, generación 1, cero flujos y sin egreso. Imagen auditada disponible, sin desplegar. Pendiente confirmar personalmente el vendedor antes de 3B.2. Sin OAuth ni repetición de pruebas históricas. Usar la consulta corregida con api_audit.at.

## 2026-12-18 · F10.2B.3A.1 · Auditoría previa a primera autorización OAuth real (`GO` condicionado)

La instalación viva `lumaescommercial` permanece intacta en `ML_MODE=PREPARACION`, `CLIENT_DEFERRED`, `stopped=false`, `generation=1`, `0` puertos publicados y `0` operaciones comerciales (`api`, `web`, `receiver`, `proxy` todavía en imagen pre-3A `dce3dbb91591`; volumen vacío `lumaescommercial_egresskey` con `Labels: null` verificado en solo lectura `[]` y compatible `rc=0`). En esta segunda revisión técnica ejecutada por Antigravity (sin cuota temporal en Codex; no auditoría independiente de Codex) se corrigieron `F-C01` (`42501` del rol `panel` en `server.cjs`), `F-A01..F-A04` (scopes `offline_access read write` permutables sin habilitar escrituras, `token_binding` para `/users/me`, parámetros/client_id/redirect_uri/timeout en `egress.cjs`, persistencia `held` mid-flight y `#btn-revoke` posconsumo, multi-pestaña `grantsByStateHash`, deshabilitación de trigger `changes` en `rehydrate`, limpieza de `stale_exchanging > 30s` y revocación de `auth_windows` en `EmergencyStop`) y se reconstruyó `lumaescommercial:2a` (`sha256:e703a7966c10d1726bb23140c13e1f7e1fb391ae58b853e381d67ca6f3181871`). Regresión posterior a la última edición aprobada (`build` 7/7, `18/18` migraciones, `typecheck`, `lint`, `42/42` Vitest · `777/777` en `137.91s`, `79/79` escenarios, `14/14` Chromium OAuth, `13/13` POSIX y `10/10` bloques Docker `b3a1synth`/`b3a1rec`); contenedores temporales detenidos. **`F10.2B.3B` y `F13.3` permanecen pausadas.** Ver `docs/auditoria/f10-2b-3a-1-auditoria-oauth-real/resumen.md` y `decision-go-no-go.md`.

## 2026-12-17 · F10.2B.3A · Preparación final de primera autorización OAuth real (concluida en `PREPARACION`)

La instalación viva `lumaescommercial` permanece intacta en `ML_MODE=PREPARACION`, `CLIENT_DEFERRED`, `stopped=false`, `generation=1` y cero operaciones comerciales (`notices=0`, `flows=0`, `permissions=0`, `journal=0`, `api_audit=0`, `sessions=2`, `VerifyClosed` verde, `ACTIVE_CONTAINERS=34` manteniendo los `27` servicios del propietario y `rem.lumaes.store` intocados). Se implementaron y validaron sintéticamente en `b3asynth`/`b3arec` el override `compose.commercial.egress.yaml`, aprovisionamiento aditivo `AddEgress` + `guard_v3.sql`, mediador mTLS exclusivo (`POST /oauth/token` `grant_type=authorization_code` y `GET /users/me`), ventana puntual acotada con cierre normal no destructivo `CloseAuthWindow`, caída PostgreSQL/Redis y respaldo/rehidratación post-OAuth. Regresión final aprobada (`compile`, `migrations 18/18`, `typecheck`, `lint`, `42/42` Vitest · `774/774`, `79/79` escenarios, `13/13` POSIX y `14/14` Chromium OAuth). **`F10.2B.3B` y `F13.3` continúan pausadas.** Ver `docs/auditoria/f10-2b-3a-preparacion-autorizacion-real/resumen.md`.

## 2026-12-17 · F10.2B.2B · Instalación Windows y publicación controlada concluidas

Instalación comercial `lumaescommercial` operativa en Alternativa A (`7/7` contenedores `Up`/`healthy`, `~193.15 MiB` RAM, `0` puertos publicados al host, `ACTIVE_CONTAINERS=34` manteniendo los `27` servicios del propietario y `rem.lumaes.store` intactos). Respaldo externo verificado (`G:\Mi unidad\RespaldosLumaes\lumaescommercial-prep-20261217-155000.box`, `1595` B, clave aparte fuera de Drive). Túnel `lumaes-commercial` conectado vía QUIC (`4` enlaces `dfw08`/`dfw06`/`qro02`) sin `noTLSVerify`, `manager.lumaes.store` protegido por Cloudflare Access + Google Auth + TOTP MFA + login `OWNER` validado en PC y teléfono móvil (datos celulares) en `ML_MODE=PREPARACION` (`Conectar` deshabilitado, `sessions=2`, `notices=0`, `flows=0`, `api_audit=0`), y `api.lumaes.store` exponiendo únicamente OAuth `403` / webhooks `400` (`404` resto). Regresión final posterior al último cambio aprobada (`42/42` Vitest · `771` pruebas, `79/79` escenarios, `13/13` POSIX, `VerifyClosed`). **`F10.2B.3` y `F13.3` continúan bloqueadas sin credenciales ni OAuth real.** Ver `docs/auditoria/f10-2b-2b-publicacion-controlada/resumen.md`.

## 2026-12-17 · F10.2B.2B.2 · Primer respaldo comercial cifrado (concluida)

F10.2B.2B.2 cerrada con respaldo real `lumaescommercial-prep-20261217-155000.box` (`1595` bytes) verificado y copiado a `G:\Mi unidad\RespaldosLumaes\` tras confirmar retiro definitivo de `KeyLumaesManager.txt` de Google Drive y Papelera (`rem.lumaes.store` y `27` contenedores del propietario intactos). En `F10.2B.2B`, además, Paso 4 (`--profile prepare`, `6/6` servicios `healthy`, `0` puertos, `VerifyClosed` y sonda TLS UID `65532`) y aprovisionamiento de credenciales/DNS del túnel `lumaes-commercial` (`InstallTunnelJson`, `ingress validate OK`, CNAME `manager`/`api`) quedaron completados manteniendo `connector` detenido hasta que el propietario configure Access + MFA (`manager.lumaes.store`), Bypass Caché y WAF IP Rate Limit (sonda externa actual `HTTP 530` confirma `manager` aún sin Access). Suite post-cambio aprobada (`771/771` Vitest, `79/79` escenarios, `13/13` POSIX, `compile`, `migrations 18/18`, `types`, `lint`). Ver `docs/auditoria/f10-2b-2b-2-primer-respaldo-comercial/resumen.md`.

## 2026-12-17 · F10.2B.2B.1 · Recuperación del aprovisionamiento Windows

Aprovisionamiento verificado sin regenerar credenciales. PostgreSQL sano, PREPARACION, STOP inactivo, cliente diferido y actividad vacía. 771 pruebas, 79 escenarios, 60 controles visuales y 13 comprobaciones específicas aprobadas. Ver docs/auditoria/f10-2b-2b-1-correccion-aprovisionamiento-windows/resumen.md.

## 2026-12-17 · Checkpoint F10.2B prepublicación comercial

Undécimo checkpoint local (`checkpoint-f10-2b-prepublicacion-comercial`) consolidando la implementación comercial en `PREPARACION` (`F10.2B.2`–`F10.2B.2B`) sobre la base `F13.1` + `F13.2` ya versionada. Cero credenciales reales, cero operaciones comerciales reales y entornos del propietario protegidos. Sin push ni publicación externa. Consultar [docs/auditoria/checkpoint-f10-2b-prepublicacion-comercial/resumen.md](auditoria/checkpoint-f10-2b-prepublicacion-comercial/resumen.md) tras el etiquetado.

## 2026-12-17 · F10.2B.2B · Instalación local Windows y preparación controlada de publicación (parcial)

Preparación técnica en Alternativa A completada manteniendo `ML_MODE=PREPARACION`, `market_disabled`, cero operaciones reales, volúmenes `lumaescommercial` vacíos para aprovisionamiento privado y `27` servicios del propietario intactos (`rem.lumaes.store`, `Guacamole`, `lumaf12local`, `lumaes-manager`, `lumaui102`). Verificados: cuotas `preserve()` (`UPGRADE_PRESERVE_IDENTICAL=true`, reserva canónica `176.48 MiB`), `Client Secret` diferido (`DEFERRED_PREPARACION_OK` / `DEFERRED_AUTH_BLOCKED_OK`), overrides Windows/túnel (`docker compose config=0`, `cloudflared ingress validate OK`), telemetría `lumb2aprivate` (`109.32 MiB` reposo / `122.05 MiB` carga, P95 `4.205 ms`, `BACKUP_VERIFY_OK`) y regresión completa (`42/42` Vitest · `771` pruebas, `79/79` escenarios, `results 60 0 51 0`, `14/14` Chromium OAuth y `FULL_REHYDRATE_RECOVERY_AND_HEALTH_OK`). Restan pendientes las acciones exclusivas del propietario en Cloudflare/DNS/energía y la validación pública/móvil previa autorización de ventana. Ver `docs/auditoria/f10-2b-2b-publicacion-controlada/resumen.md`.

## 2026-12-17 · F10.2B.2A.1 · Auditoría técnica y prepublicación

Prepublicación auditada y validada: OAuth subdominios en Chromium `14/14`, mediador de egreso separado `egress.cjs` + `api_audit`, receptor `642` avisos (`429` anti-ráfaga `missing-id`, P95 `4.961 ms`), `SECURITY DEFINER` (`commercial_ddl`), `rehydrate` en 8 volúmenes vacíos y `cloudflared ingress validate OK`. Regresión completa posterior al último cambio: `compile`, `typecheck`, `lint`, `42/42` Vitest (`768` pruebas), `79/79` escenarios, `BFF`, `check`, `probe` y UI Playwright `60/60`. `lumaaudit141` y `lumb2aprivate` detenidos con volúmenes conservados; `27` servicios del propietario intactos. Ver `docs/auditoria/f10-2b-2a-1-auditoria-prepublicacion/resumen.md`.

## 2026-12-17 · F10.2B.2A · Implementación del entorno comercial

Entorno comercial `lumaescommercial` implementado y validado sintéticamente (`PREPARACION`, mTLS, roles SQL, `v2.<kid>`, PKCE/cuarentena, receptor P95 `3.623 ms`, respaldo/restauración). Regresión: `765` pruebas en `42` archivos Vitest (`758` base + `7` nuevas), `79` escenarios históricos, BFF/SQL y `60/60` comprobaciones Playwright UI v01–v18 aprobadas. `18` migraciones y `f131.sql`/`f132.sql` intactos. Sin OAuth real, DNS ni publicación. Ver `docs/auditoria/f10-2b-2a-implementacion-entorno-comercial/resumen.md`.

## 2026-12-17 · F10.2B.2 · Preparación comercial privada

Preparación privada. 758 pruebas y 79 escenarios aprobados. Sin DNS para manager, api ni demo en la consulta local. Bloque 140 detenido. Sin OAuth real ni publicación. Ver docs/auditoria/f10-2b-2-preparacion-infraestructura-comercial/resumen.md.

## 2026-12-17 · F13.2 · Procesamiento autónomo de ventas sintéticas

758/758 pruebas y 79/79 escenarios. 243 ventas sintéticas, 379 obligaciones terminadas y cinco recuperaciones. Laboratorio 139 detenido con concesiones revocadas. Sin operaciones reales. Ver docs/auditoria/f13-2-procesamiento-autonomo-ventas/resumen.md.

## 2026-12-16 · F13.1 · Principal operativo privado

Sobre el checkpoint F12.6.1 en ebc11e8 se incorporó la identidad sales-reader para recuentos sintéticos con firma Ed25519, concesión OWNER versionada, revocación y recibos transaccionales. La extensión SQL de testing es explícita y conserva las 18 migraciones Prisma y el BAT. No ejecutar los arneses de fallo en una instalación compartida. La sesión humana no concede autoridad a una instancia de servicio.

Regresión completa de 737 pruebas y 79 simulaciones. Evidencia y límites en docs/auditoria/f13-1-principal-operativo-independiente/. F10.2B permanece bloqueada. F13.2 es una propuesta pendiente de autorización. Sin activación comercial ni ejecución autónoma permanente.

## 2026-12-16 · Candidato F12.6.1

Consolidación local de personalizaciones v15–18 y lanzador de Windows con Chrome. scripts/audit-f12-launch.ps1 prepara una copia desechable exclusiva y scripts/audit-f12-recovered.cjs valida lecturas administrativas tras recuperación. Mantener separado lumaf12local. La aceptación rápida no habilita comercio. F10.2B y F13 siguen pendientes. Consultar los resultados posteriores al commit en docs/auditoria/f12-6-1-checkpoint-frontend-personalizaciones cuando estén disponibles.

Las opciones 17 y 18 del BAT usan un evento nativo de WinForms para mostrar y ocultar la contraseña sin depender de la consola de PowerShell. Se comprobaron cuatro clics por ventana con cuentas ficticias. Cerrar y volver a abrir el BAT para cargar el cambio.

## Acceso de prueba en Chrome · 2026-12-15

El BAT usa Google Chrome con perfil aislado y certificado local. Abre Personalizaciones F12 con 10 y consulta su cuenta de prueba con 17 (3450). Para el entorno habitual usa 3 y 18 (3447). Son cuentas distintas. La ventana muestra los datos locales en modo de solo lectura. La cuenta se conserva al reiniciar. La sesión y la conexión simulada tienen vencimientos independientes.


## 2026-12-15 · Personalizaciones F12 en Windows

Usa scripts/actualizar-lumaes.bat, opción 9 para iniciar lumaf12local y 10 para abrir Edge en https://127.0.0.1:3450/login. La cuenta sintética está en .local/lumaf12local/admin.private.json. La opción 11 actualiza con respaldo, 12 cambia de generación con confirmación, 13–15 muestran estado, registros y validación, 16 detiene sin borrar. Si recibes 429 espera cinco minutos. Las opciones 1–8 siguen correspondiendo al entorno anterior. Consulta la [guía del propietario](auditoria/f12-6a-lanzador-local-personalizaciones/guia-pruebas-propietario.md) y el [informe F12.6A](auditoria/f12-6a-lanzador-local-personalizaciones/resumen.md). Suite final 724/724, 79 escenarios históricos y persistencia de 500 piezas en 86020. Auditoría 133 detenida. Sin nuevo checkpoint.

## 2026-12-15 · F12.6 · Preparación de personalizaciones

[Bandeja, liberaciones históricas y cuatro guías de integración](auditoria/f12-6-preparacion-frontend-personalizaciones/resumen.md). Perfil privado f12 con 60 ventas. Suite 689/689, 79 escenarios y 60 comprobaciones de navegador. Sin cambios visuales ni migraciones. lumaaudit131 detenido. Cambios locales sin commit. Esperar autorización para otra fase.

## F12.5 · Consolidación local de F12

Candidato con las migraciones 15 a 18 y pruebas privadas de respuestas, custodia, instrucciones, suficiencia y trabajo sintético. Ejecutar scripts/audit-f12.ps1 en un clon limpio con bloque libre. La validación y el identificador final se documentan después del commit. No activar integración real ni avanzar de fase.

## F12.4 · 14 de diciembre de 2026

F12.4 validada en testing privado. 680 pruebas y 79 escenarios aprobados. Sin acciones comerciales, físicas ni logísticas. Continúan bloqueadas F10.2B e integración real. [Informe](auditoria/f12-4-aprobacion-preparacion-produccion/resumen.md).

## F12.3 · 14 de diciembre de 2026

F12.3 validada en testing privado. 647 pruebas y 79 escenarios aprobados. SUFFICIENT no autoriza producción ni mensajería. F10.2B e integración comercial siguen bloqueadas. [Informe](auditoria/f12-3-validacion-cobertura-suficiencia/resumen.md).

## F12.2 · 14 de diciembre de 2026

F12.2 validada en testing privado. Suite 618/618, laboratorio 79/79, 100 ciclos concurrentes de edición. La asignación numérica no implica suficiencia ni aprobación. F10.2B e integración real siguen bloqueadas. [Informe](auditoria/f12-2-instrucciones-personalizacion-piezas/resumen.md).

## F12.1 · 14 de diciembre de 2026

Recepción privada de respuestas mediante SalesNotice y ReplyFlow. Migración 15, BuyerReply, ReplySource, ReplyAudit y operación replyPage. Revisión conservadora en F11. 597/597 pruebas, 79 escenarios y 100 ciclos concurrentes con 100 identidades únicas. lumaaudit126 detenido. Sin activación comercial. Ver docs/auditoria/f12-1-recepcion-respuestas-comprador/resumen.md para alcance y límites de custodia. F12.2 y F13 pendientes de autorización.


## F11.5.1 · 14 de diciembre de 2026

Candidato local de F11.5 y vistas v11–v14. Validación independiente y resultado de etiqueta en docs/auditoria/f11-5-1-checkpoint-frontend-automatizacion. Sin autorización comercial ni inicio de fases posteriores.


## F11.5 · Preparación para Antigravity

POST /api/admin/catalog incorpora productos paginados, plantillas locales, consulta por venta e indicadores filtrables. Migración aditiva 14. Vitest 548/548, laboratorio 79/79 y tres perfiles verificados en lumaaudit124, detenido. Sin cambios visuales ni autorización comercial. Para actualizar, opción 2 del BAT y opción 4 para carga explícita de muestras. Ver docs/auditoria/f11-5-preparacion-frontend-automatizacion/resumen.md y cuatro handoffs. Pendiente referencia v11, sin iniciar etapas posteriores.


## F11.4 · 13 de diciembre de 2026

Candidato local sobre fe19971. Consolida F10.2A.2 y F11.1–3, con trece migraciones y envío exclusivo de ensayo. La etiqueta depende de la reconstrucción independiente. Consultar el informe posterior en docs/auditoria/f11-4-checkpoint-automatizacion-personalizacion. Continúan bloqueadas las operaciones comerciales y las fases siguientes.


## F11.3 · 2026-12-13

[Despacho privado y recuperación](auditoria/f11-3-envio-seguro-mensajes/resumen.md). Migración 13, suite completa de 520 pruebas, 79 escenarios históricos y 100 ciclos sin transmisiones duplicadas observadas. lumaaudit122 detenido. Sin operación comercial, cambios visuales ni checkpoint. F11.4 y F12 requieren autorización separada.

## F11.2 · 2026-12-13

[Decisiones y borradores locales](auditoria/f11-2-motor-decisiones-personalizacion/resumen.md). Migración 12, suite final de 490 pruebas, 79 escenarios históricos y cien ciclos sin duplicados observados. lumaaudit121 detenido, oauthfake terminó con código 137. Sin escritura comercial ni automatización. Las fases siguientes requieren autorización.

## F11.1 · 2026-12-13

[Catálogo y reglas de personalización](auditoria/f11-1-catalogo-reglas-personalizacion/resumen.md). Migración 11 aditiva, clasificación por variante, revisiones y evaluación local de órdenes. Pasaron 427 pruebas previas y 30 nuevas, 79 escenarios y los casos A–J. lumaaudit120 detenido. Sin conexión comercial, automatización ni cambios visuales. F11.2 y UI v11 pendientes de autorización.

## F10.2A.2 · 2026-12-13

[Estabilización privada](auditoria/f10-2a-2-estabilizacion-comercial/resumen.md). OAuth entre sitios, protección SSR, cobertura temporal y corte en dos procesos validados. Pasaron 427 pruebas, 79 escenarios, 10 migraciones y 110 combinaciones de interfaz. lumaaudit119 detenido. Continúan bloqueados el alta y el transporte comerciales. F10.2B y F11 requieren autorización independiente.

## F10.2A.1 · 2026-12-13

[Candidato local](CONSOLIDACION-F10-2A-1.md) con BFF privado, UI v07–v10 y lanzador Windows. Mantener el aislamiento de testing y el bloqueo comercial. Sin avance de fase.

## F10.2A · 2026-12-13

[Preparación frontend](auditoria/f10-2a-preparacion-frontend/resumen.md) concluida en testing privado con cuatro consultas de lectura, 395 pruebas y 79 escenarios aprobados. [Arranque para Antigravity](auditoria/f10-2a-preparacion-frontend/guia-entorno-antigravity.md). Backend en pausa. El diseño v07 queda pendiente de autorización. Sin conexión comercial ni cambios visuales.

## F10 · 2026-12-12

[Integración privada de monitoreo](auditoria/f10-integracion-monitoreo/resumen.md). TLS, OAuth entre hosts, servicios y recuperación probados con contratos aislados. Pasaron 363 pruebas y 79 escenarios. Sin activación comercial ni migración adicional. R2 comercial sigue abierto. No avanzar sin autorización.


## F09 · 2026-12-12

[Procesamiento y sincronización de ventas](auditoria/f09-procesamiento-sincronizacion-ventas/resumen.md) en contratos privados. Décima migración validada solo en laboratorio. Pasaron 327 pruebas y 79 escenarios. Sin ruta comercial ni automatización. R2 comercial sigue abierto. Esperar autorización para F10.


## F08 · 2026-12-12

[Adaptador Marketplace MLM](auditoria/f08-adaptador-mercadolibre/resumen.md) con consultas controladas, OAuth y custodia separados. Migración 9 validada solo en laboratorio. Pasaron 285 pruebas y 79 escenarios. Tráfico comercial deshabilitado. Pendientes HTTPS entre subdominios, permisos, transporte autorizado y R2 comercial. Esperar autorización para F09.


## F07 · Recepción sintética

[Recepción durable y recuperación R2](auditoria/f07-recepcion-durable-webhooks/resumen.md) solo en testing con overlay explícito. Octava migración validada en bases aisladas. UI v06 conservada. No usar /lab/events para recepción productiva. Quedan pendientes habilitación comercial, consolidación Git y autorización independiente de F08.


## F06 · 12 de diciembre de 2026

[Custodia cifrada y renovación](auditoria/f06-custodia-renovacion-tokens/resumen.md) en testing con proveedor ficticio. Séptima migración validada en recursos aislados. La operación comercial continúa bloqueada. Conservar F05 y F06 pendientes de consolidación y no reutilizar el laboratorio para producción.


## F05 · 12 de diciembre de 2026

[OAuth con PKCE S256](auditoria/f05-oauth-pkce/resumen.md) disponible exclusivamente en testing aislado con proveedor ficticio. Se mantiene la sesión Strict F04. Sin cuenta comercial, custodia ni activación del entorno habitual. Pendientes la aprobación independiente de DevCenter y la autorización de F06. Usar el overlay de pruebas indicado en el informe y conservar las restricciones F03.


## Alta de reglas y guías

Entrega local cerrada. El formulario de /laboratorio permite crear reglas mixtas y estándar. Se verificaron las altas desde el BFF, persistencia consultada en NestJS, rechazo de duplicados con 409 y lectura del PNG original. Vitest aprobó 31 pruebas. Queda pendiente validar el mapeo con ventas reales.


## Cierre de fase 4 · 29 de noviembre de 2026

Fase 4 cerrada para el laboratorio local. La integración web, BFF y NestJS conserva las reglas, el detalle y las imágenes del contrato. Pasaron la compilación, typecheck, lint, las 25 pruebas Vitest y los 79 escenarios del simulador. Se verificó en Edge la recuperación de un PNG que falla durante la carga inicial, en escritorio y móvil emulado. La integración con Mercado Libre real sigue pendiente.

## Guías de grabado por publicación

El backend del simulador selecciona plantilla y PNG por publicación y variante. Se probaron 79 escenarios y se verificaron cinco detalles de pedido vía API.


## Solicitud automática de personalización

Automatización local de la solicitud inicial disponible para las ventas simuladas. Se verificaron los 75 escenarios, incluidos venta mixta, estándar, duplicados y entrega incierta. La integración real y la configuración de SKU del negocio están pendientes.


## Pedidos de corridas del laboratorio

Las nuevas ejecuciones desde el laboratorio web que obtienen una venta guardan el pedido principal en PostgreSQL. La bandeja comparte búsqueda, filtros, paginación y conteos entre estos pedidos y los siete ejemplos iniciales.


## Fase 4 · Integración local del taller

El tablero y los pedidos consultan NestJS y muestran siete pedidos sintéticos reproducibles. El laboratorio ejecuta escenarios por medio de la API y WireMock. Las corridas conservan su identificador y sus recibos. La consulta de pedidos sigue usando fixtures compartidos.


## Actualización vigente · Fase 3

Fase actual: 3, simulador técnico implementado y validado. Directorio definitivo D:\Desarrollo\LumaesManager. Los siete contenedores de desarrollo pasaron sus verificaciones de salud. El ensayo completo aprobó 74 casos y la regresión de fase 2 aprobó 10 pruebas. Ver [informe](SIMULATION_SCENARIOS.md). Próxima fase propuesta: interfaz y dashboard, pendiente de autorización.

Fase actual: 2, infraestructura local y primera migración. El [informe de fase 2](FASE_2.md) contiene las evidencias. Historial de fase 1: Se crearon árbol, especificaciones del MVP, modelo lógico, matriz de tecnología, fuentes oficiales, plan de pruebas, 12 diagramas y 14 ADR. Aplicaciones, servicios y migraciones quedan para fases autorizadas posteriores.

## Decisiones y pendientes
El propietario fijó raíz D:, fase documental, infraestructura aislada, Windows local, Git local con publicación a cargo del propietario y efectos externos desactivados. Diseño propuesto: monolito modular, puertos y adaptadores, outbox, sesiones revocables y archivos privados. Node 24 y Prisma 7 quedaron fijados y probados en F2. Quedan por acordar la política de confirmación, ventanas de seguimiento, retención y RPO/RTO. Las credenciales y autorización del canal siguen pendientes y solo condicionan pruebas reales. La F2 fue autorizada expresamente; el siguiente hito requiere autorización de F3.

## Continuidad tras el primer commit
El propietario publicó e75f3eb en main. Se actualizaron las instrucciones de agentes, desarrollo, ADR-014, riesgos, estado, transferencia y changelog. Esa intervención precedió a la autorización de F2.

## Registro de intervención
Raíz inicialmente vacía. Archivos nuevos: AGENTS.md, README.md, CHANGELOG.md; bajo docs, REQUIREMENTS, ARCHITECTURE, TECH_STACK, DATABASE, SECURITY, INTEGRATION_MERCADOLIBRE, SIMULATOR, AUTOMATION, UI_UX, DEVELOPMENT, TESTING, DEPLOYMENT, ROADMAP, PROJECT_STATUS, HANDOFF y RISKS (todos .md); decisions/ADR.md y diagrams/ARQUITECTURA.md. Directorios de aplicaciones, paquetes, infraestructura, scripts y pruebas reservados.

Comprobaciones de entorno: raíz efectiva verificada, versiones de host contrastadas con PATH del agente, ocho contenedores existentes enumerados en modo lectura. Fuentes oficiales de Node, frameworks, ORM, gestor, colas y canal consultadas. El [acta](handoff/VERIFICACION.md) registra las verificaciones de cierre. Sin instalaciones ni pruebas de ejecución del producto. Registro histórico de cierre de F1. La base ejecutable utiliza Node 24 aislado.

Contexto para la colaboración de Antigravity en el frontend: [guía de transferencia](handoff/FRONTEND.md).


## F02 · 11 de diciembre de 2026

[Estabilización de BullMQ y reproducción local](auditoria/f02-estabilizacion/resumen.md). Pasaron 53 pruebas, 79 escenarios y 300 ciclos en testing aislado. Revisión local pendiente de versionado. F03 no iniciada.
