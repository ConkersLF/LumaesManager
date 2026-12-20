# Resultados de pruebas y verificaciones · F10.2B.3A.1

Todas las ejecuciones listadas a continuación fueron realizadas **después de la última edición de código (`infrastructure/commercial/server.cjs`)**, sin pruebas omitidas, aserciones reducidas ni sustitución por mocks superficiales.

---

## 1. Resumen cuantitativo observado

| Suite / Verificación | Imagen / Entorno | Resultado observado | Duración / Conteo |
|---|---|---|---|
| **Build de imagen comercial** | `lumaescommercial:2a` (`sha256:e703a796...`) | **PASS** | `0.2s` (cache deps + copia final) |
| **Validación Compose comercial** | `docker compose -p lumaescommercial ... config --quiet` | **PASS** (`0`) | Todas las definiciones + overlays Windows/Egress/Tunnel |
| **Comprobaciones POSIX en `tmpfs`** | `lumaescommercial:2a` (`verify-provision.test.cjs`, `--cap-drop ALL` + caps mínimos, `ML_MODE=PREPARACION`) | **PASS** (`13/13`) | `repeat`, `no replacement`, `mode`, `uid`, `gid`, `missing`, `extra`, `link`, `empty`, `identity and keys unchanged`, `deferred`, `different db credential`, `marker` |
| **Build monorepo + Prisma generate** | `lumaaudit141:test` (`sha256:104a2133...`) | **PASS** (`0`) | Prisma v7.10.1 + 7/7 proyectos (`apps/web` Next.js 16.4.6 + `apps/api` + `apps/worker` + 4 `packages/*`) |
| **Estado migraciones Prisma** | `lumaaudit141` PostgreSQL (`prisma migrate status`) | **PASS** (`0`) | `18 migrations found`, `Database schema is up to date!` |
| **Typecheck** | `lumaaudit141` (`pnpm typecheck`) | **PASS** (`0`) | 7/7 proyectos TypeScript |
| **Lint** | `lumaaudit141` (`pnpm lint`) | **PASS** (`0`) | `eslint apps packages tests` sin errores |
| **Suite Vitest completa** | `lumaaudit141` (`vitest run --no-file-parallelism`) | **PASS** (`42/42` archivos, `777/777` tests) | `137.91s` (`commercial-environment.test.ts` ampliado + todas las pruebas previas) |
| **Escenarios históricos de laboratorio** | `lumaaudit141` (`node /lab/lab.mjs test`) | **PASS** (`79/79`) | `A..J`, ventas, chat, eventos, envíos, auth, fallas HTTP/timeout, guías mixtas |
| **Escenarios OAuth en Chromium real** | `lumaaudit141-browser:test` (`sha256:8c03da9d...`, `b3a1_browser_audit.cjs`) | **PASS** (`14/14` + `count=6` audit + receiver `429`/`200`) | `ALL_14_CHROMIUM_OAUTH_SCENARIOS_PASS` en `16s` |
| **Suite sintética Docker stack (`b3a1synth` + `b3a1rec`)** | `lumaescommercial:2a` (`b3a1_stack_audit.ps1` pasos 1–9 + `b3a1_step10.ps1`) | **PASS** (`10/10` bloques integrados) | RBAC SQL `42501`, mTLS, políticas egress, carrera `consume_egress_call`, `#btn-revoke` posconsumo, multi-pestaña, caídas Redis/PG, `api_audit_fallback`, Backup/Verify/Rehydrate `held=5`/`journalHeld=10`, volumen sin etiquetas (`rc=0`), `EgressDown` conserva custodia (`5\|10`), `EmergencyStop` (`t\|2\|DESHABILITADO\|0\|0`) |
| **Inspección no destructiva `lumaescommercial`** | Docker live host | **PASS** (`0`) | `VerifyClosed` (`0` puertos publicados, `ML_MODE=PREPARACION`), 7 servicios intactos (`Up 3h..6h`), `lumaescommercial_egresskey` vacío (`Labels: null`) |

---

## 2. Desglose de escenarios negativos probados

### OAuth y custodia (`commercial-environment.test.ts`, `b3a1_browser_audit.cjs`, `b3a1_db_probe.cjs`)
- `state` inválido/adulterado y cookie `__Host-ml_oauth` ausente/ajena -> `BRW_BAD_STATE_AND_COOKIE_OK`.
- PKCE incorrecto (`code_verifier` alterado) -> rechazo en proveedor (`invalid_grant`) -> `BRW_INVALID_PKCE_OK`.
- Repetición de callback de un solo uso -> `BRW_SINGLE_USE_REPLAY_BLOCKED_OK`.
- Sesión sustituida y `/logout` durante el flujo -> `BRW_SWAPPED_SESSION_BLOCKED_OK`, `BRW_LOGOUT_DURING_FLOW_OK`.
- Vendedor incorrecto (`identity_mismatch`), error del proveedor sin filtrar `error_description` (`BRW_ML_ERROR_DESCRIPTION_OK`).
- Ventana expirada (`BRW_EXPIRATION_OK`) y expiración/cierre normal en vuelo conservando tokens válidamente obtenidos (`held` intacto).
- Scopes permutados (`read offline_access`, `offline_access read`, `offline_access read write`, `write offline_access read`), scopes faltantes (`scope_missing`), inesperados (`scope_unexpected`), duplicados/inválidos (`scope_invalid`), `refresh_token` ausente (`refresh_token_missing`), `expires_in` variable válido.
- Resultado incierto (`uncertain`) sin reintento automático.

### Mediador de egreso y RBAC SQL (`b3a1_db_probe.cjs` sobre `b3a1synth`)
- Certificado peer inválido -> `401 peer_denied`; sin certificado cliente -> rechazo TLS.
- Modo `PREPARACION` -> `403 mode_blocked`.
- Host incorrecto (`evil.test`) -> `403 host_denied`; IP literal (`127.0.0.1`) -> `403 ip_literal_denied`.
- Ruta no permitida (`/orders/search`, `/orders/123`, `/messages/...` GET y POST) -> `403 route_denied`.
- Parámetros query (`/users/me?x=1`) -> `403 query_denied`.
- Intento de renovación (`grant_type=refresh_token`) -> `403 refresh_blocked`.
- `client_id` incorrecto (`invalid_client_id`), `redirect_uri` incorrecto (`invalid_redirect_uri`), token arbitrario en `GET /users/me` (`403 token_binding_mismatch`).
- Presupuesto concurrente en PostgreSQL real (`Promise.all` sobre `consume_egress_call`): 1 permitido, 1 bloqueado (`window_call_limit`); llamadas denegadas no consumen presupuesto (`token_calls=0`, `me_calls=0`).
- Rol SQL `egress_mediator`: bloqueado con SQLSTATE `42501` en `SELECT` sobre `flows`, `notices`, `panel_sessions`, `permissions`, `journal`, `installation.marker` (`RBAC_42501_EGRESS_MEDIATOR_OK`).

### Resiliencia, caída de infraestructura y recuperación (`b3a1_stack_audit.ps1`, `b3a1_step10.ps1`)
- Caída de Redis: webhook receptor conserva respuesta `200 OK` (`WEBHOOK_STATUS_200_OK`).
- Caída de PostgreSQL: webhook receptor devuelve `503`, mediador falla cerrado (`403 audit_db_unavailable`) emitiendo JSON sanitizado `api_audit_fallback` en `stderr` con cero secretos en logs (`PG_DOWN_EGRESS_STDERR_FALLBACK_NO_LEAKS_OK`).
- `Backup` -> `Verify` -> `Restore` -> `Rehydrate` sobre `b3a1rec`: `5` flujos `held` descifrados íntegros (`APP_USR_HELD_001`, `TG_HELD_001`, `scope='offline_access read write'`), `3` avisos `notices`, `22` `auth_windows`, `96` `api_audit`, `10` entradas `journal(category='held')` sin duplicación por trigger (`REHYDRATE_DEEP_CHECK_OK`).
- Conservación en `EgressDown` (`5|10`) y revocación completa en `EmergencyStop` (`STOP_STATE: t|2|DESHABILITADO|0|0`).

---

## 3. Estado final de limpieza del entorno de pruebas

- `lumaaudit141`, `b3a1synth` y `b3a1rec`: todos sus contenedores temporales detenidos tras las pruebas (verificado con `docker ps`); volúmenes y proyectos previos del propietario preservados íntegramente.
