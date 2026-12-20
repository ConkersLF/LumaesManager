# Resultados de verificación del estado estable (`checkpoint-f10-2b-prepublicacion-comercial`)

## 1. Suite de estabilidad ejecutada justo antes de crear `d663daf` (`lumaaudit141`)

| Control obligatorio | Ejecución exacta verificada | Resultado observado |
|---|---|---|
| **Integridad Git previa** | `git fsck --full --no-dangling` + conteo de staging (`129`) | **`GIT_FSCK_EXIT=0`** |
| **Manifiestos Compose** | `docker compose -f compose.commercial.yaml -f compose.commercial.windows.yaml -f compose.commercial.tunnel.yaml --profile prepare --profile tunnel config --quiet` | **`COMPOSE_CONFIG_EXIT=0`** |
| **Validación Cloudflare Tunnel** | `cloudflared@sha256:4955524a... tunnel --config /etc/cloudflared/config.yml ingress validate` (`--network none`) | **`Validating rules ... OK`** (`0`) |
| **Prisma + Build monorepo** | `audit-f12.ps1 -Phase compile -SubnetId 141 -Development` (`prisma generate 7.10.1` + `Next.js 16.4.6` + 6 paquetes) | **Aprobado** (`0`) |
| **18 migraciones y extensiones** | `audit-f12.ps1 -Phase migrations` + SHA-256 `f131.sql` / `f132.sql` | **`18 migrations ... Database schema is up to date!`**, `f131`/`f132` intactos |
| **Typecheck y Lint** | `frontend-testing.ps1 types` (`7` proyectos `tsc --noEmit`) + `lint` (`eslint apps packages tests`) | **Aprobado** (`0` errores) |
| **Suite completa Vitest** | `frontend-testing.ps1 -Action suite -Regression -Audit -AuditBlock 141 -Pieces` | **`Test Files 42 passed (42)`**, **`Tests 771 passed (771)`** en `133.64 s` (`0` omitidas/relajadas) |
| **Cierre limpio `lumaaudit141`** | `audit-f12.ps1 -Phase stop -SubnetId 141 -Development` | Detenido preservando volúmenes (`27` activos del propietario intactos) |

## 2. Evidencias integrales recientes conservadas sobre el mismo código y scripts (F10.2B.2B, sin cambios de código posteriores)

- **Cuotas SQL independientes (`commercial-quota-test.ps1`):** `UPGRADE_PRESERVE_IDENTICAL=true`, `missing-id=20 000`, `variant=45 000`, reserva canónica real `176.48 MiB`, `SET ROLE intake` ok.
- **`Client Secret` diferido + permisos POSIX (`test-deferred-provision.cjs`):** `DEFERRED_PREPARACION_OK`, `DEFERRED_AUTH_BLOCKED_OK`, `LATE_CLIENT_BIND_OK`, `65532:65532 0400`.
- **Ensayo privado `lumb2aprivate`:** `upgrade_v2`, `commercial-trial.cjs PASS` (`748` avisos, `189` dup, P95 `4.205 ms`, `109.32 MiB` reposo / `122.05 MiB` carga) y `BACKUP_VERIFY_OK` formato `2`.
- **79 escenarios históricos, BFF y visual UI (`lumaaudit141`):** **`79/79` `PASS`**, `BFF 200 400 404 403 401 OK`, `Chromium BFF SQL OK normal 54`, Playwright **`results 60 0 51 0`**, `F126 BFF OK`, `503 unavailable OK`.
- **Flujo OAuth en Chromium real y `rehydrate` (`run_browser_audit.ps1`):** **`ALL_14_CHROMIUM_OAUTH_SCENARIOS_PASS`**, `BRW_EGRESS_AND_API_AUDIT_OK count=10`, `RECEIVER_ABUSE_GUARD_429_AND_CANONICAL_200_OK`, **`FULL_REHYDRATE_RECOVERY_AND_HEALTH_OK`**.
