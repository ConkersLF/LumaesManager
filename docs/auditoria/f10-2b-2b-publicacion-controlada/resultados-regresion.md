# F10.2B.2B · Resultados completos de reconstrucción, ensayos y regresión final

Todas las comprobaciones descritas a continuación se ejecutaron **después del último cambio funcional** en código, SQL, manifiestos Compose y scripts PowerShell, con `0` pruebas eliminadas, `0` aserciones relajadas y `0` operaciones comerciales reales.

## 1. Matriz de verificación posterior al último cambio

| Verificación | Comando / Entorno efectivo | Resultado exacto observado |
|---|---|---|
| **Sintaxis PowerShell 5.1** | `Parser::ParseFile` sobre los 5 scripts `scripts/commercial-*.ps1` | **`5/5` `SYNTAX_OK`** |
| **Manifiestos Compose + `tunnel.yml`** | `docker compose -f compose.commercial.yaml -f ...windows.yaml -f ...tunnel.yaml --profile prepare --profile tunnel config --quiet` + `cloudflared ... ingress validate` | **`CONFIG_EXIT=0`**, **`Validating rules ... OK`** (`VALIDATE_EXIT=0`) |
| **Imagen comercial `lumaescommercial:2a`** | `docker compose -f infrastructure/docker/compose.commercial.yaml build provision` (`--frozen-lockfile`) | **Aprobado** (`sha256:c7d8c488...`) |
| **Cuotas independientes SQL (`preserve()`)** | `scripts/commercial-quota-test.ps1` sobre PostgreSQL 18 efímero `--network none --tmpfs` (`scripts/commercial-quota-test.sql`) | **`UPGRADE_PRESERVE_IDENTICAL=true`**, `missing-id=20 000` (`29.66 MiB`), `variant=45 000` (`79.52 MiB`), **reserva canónica `176.48 MiB`** (`155 003` filas hasta `261.05 MiB`), `SET ROLE intake` ok, exit **`0`** |
| **Client diferido y permisos POSIX** | `test-deferred-provision.cjs` dentro de `lumaescommercial:2a` (`--network none`) | `1000:1000 400` (`api/config`, `api/client`), `65532:65532 400` (`tunnel/proxy.crt`, `tunnel.json`), **`DEFERRED_PREPARACION_OK`**, **`DEFERRED_AUTH_BLOCKED_OK`**, **`LATE_CLIENT_BIND_OK`**, no sobrescritura `OK` (exit `0`) |
| **Ensayo privado `lumb2aprivate`** | `upgrade_v2`, arranque 6 contenedores `--profile prepare`, telemetría `docker stats`, `commercial-trial.cjs` y `backup`/`verify` formato `2` | **`PASS`**: `0` puertos host, `10` SQL negativas `42501`, `P95 HTTPS = 4.205 ms`, `P95 SQL = 2.077 ms`, `notices = 748` (`dup = 189`), rechazo clave falsa/vacía/alterada, **`BACKUP_VERIFY_OK=restored restore_a5c7100e9c91d94f 0 748`** |
| **Reconstrucción `lumaaudit141`** | `audit-f12.ps1 -Phase compile` + `database` + `migrations` (`18` migraciones) + `services` + `types` + `lint` | `prisma generate` `7.10.1`, `pnpm -r build` (`Next.js 16.4.6` + 6 paquetes), `18 migrations ... up to date!`, `typecheck` **`0`**, `eslint` **`0`** |
| **Suite automatizada Vitest (`lumaaudit141`)** | `frontend-testing.ps1 -Action suite -Regression -Audit -AuditBlock 141 -Pieces` | **`Test Files 42 passed (42)`**, **`Tests 771 passed (771)`** en `133.89 s` (`758` base + `10` previas F10.2B.2A/2A.1 + **`3` nuevas F10.2B.2B**) |
| **79 escenarios históricos** | `audit-f12.ps1 -Phase scenarios -SubnetId 141 -Development` | **`79/79 PASS`** (`A`..`guia-rechazada`) |
| **BFF, Integridad SQL, UI Visual, F12, Outage** | `seed normal` → `bff` → `check` → `visual` → `f12` → `probe` → `outage` → `stop` | `BFF 200 400 404 403 401 OK`, `Chromium BFF SQL OK normal 54`, `results 60 0 51 0`, `F126 BFF OK`, `503 unavailable OK` |
| **Chromium OAuth 14 escenarios + `rehydrate`** | `run_browser_audit.ps1` contra `lumaescommercial:2a` y Chromium Playwright | **`ALL_14_CHROMIUM_OAUTH_SCENARIOS_PASS`**, `BRW_EGRESS_AND_API_AUDIT_OK count=10`, `RECEIVER_ABUSE_GUARD_429_AND_CANONICAL_200_OK`, **`FULL_REHYDRATE_RECOVERY_AND_HEALTH_OK`** (`61` avisos, `10` auditorías, `8` flujos) |

| **Regresión final tras ajuste `TunnelUp` (`task-1693`, PS 5.1 + `lumaaudit141`)** | `Parser::ParseFile` (`6/6` scripts `.ps1`), `BAT` (`6/6`), `13/13` POSIX `--tmpfs`, suite PS 5.1 (`b2b2rec` + `lumb2aprivate`), `compile`, `migrations` (`18/18`), `types`, `lint`, `Vitest`, `scenarios` y `VerifyClosed` | **`ALL_FINAL_REGRESSION_PASS`**: `42/42` Vitest (**`771/771`**, `144.47 s`), **`79/79`** escenarios, **`13/13`** POSIX, `DEFERRED_RECOVERY_FULL_OK`, `0` puertos host (`ACTIVE_CONTAINERS=34`) |

## 2. Validación externa ejecutada tras autorización de ventana pública (`ML_MODE=PREPARACION`)

- **Túnel `lumaes-commercial` y borde HTTPS:** `4` enlaces QUIC (`dfw08`, `dfw06`, `qro02` x2), `GET manager.lumaes.store/integracion/mercadolibre` → `302` Access + Google + TOTP MFA + login `OWNER` aprobado tanto en **PC** como en **teléfono móvil por datos celulares** (`Preparación`, `<button disabled>Conectar</button>`, `sessions=2`), `GET api.lumaes.store/auth/...` → `403`, `POST /webhooks/mercadolibre` ajeno/inválido → `400`, rutas ajenas → `404`, `demo.lumaes.store` → `NXDOMAIN`, `rem.lumaes.store` → `302` intacto.
- **Bloqueos mantenidos:** **OAuth real (`F10.2B.3`), `Client Secret` real, lecturas/mensajes comerciales y `F13.3` permanecen bloqueados hasta nueva autorización expresa.**
