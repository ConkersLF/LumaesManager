# Resultados de pruebas ejecutadas · F10.2B.3A

Todas las comprobaciones listadas abajo fueron ejecutadas **después del último cambio funcional** en esta sesión y observadas con código de salida `0`. Las validaciones visuales de UI `v01`–`v18` (`60` controles) y `lumaf12local` se distinguen expresamente como **heredadas** de fases previas al no modificarse componentes React (`apps/web/app/**`).

## 1. Matriz de resultados observados (nuevas ejecuciones)

| Suite / Verificación | Alcance | Resultado exacto observado |
|---|---|---|
| **Compose Config** (`docker compose ... config --quiet`) | `compose.commercial.yaml` + `windows` + `egress` + `egress.windows` + `tunnel` | `COMPOSE_CONFIG_OK` (`0` errores) |
| **Compilación monorepo** (`docker build -f infrastructure/docker/Dockerfile`) | `prisma generate` v7.10.1 + `pnpm build` (7 proyectos workspace incluyendo Next.js 16.4.6) | Exit `0` |
| **Migraciones Prisma** (`lumaaudit141`) | `migrate` + `prisma migrate status` | **`18`** migraciones intactas + `f131.sql`/`f132.sql` |
| **Verificación estática** (`lumaaudit141`) | `pnpm typecheck` y `pnpm lint` | Exit `0` (sin errores) |
| **Suite Vitest completa** (`lumaaudit141`) | Todos los archivos del monorepo (excl. runner POSIX tmpfs) | **`42/42` archivos · `774/774` pruebas aprobadas** (`14/14` en `commercial-environment.test.ts`), `143.75 s`, `0` fallos |
| **Escenarios históricos** (`lumaaudit141`) | `node /lab/lab.mjs test` | **`79/79` escenarios aprobados** (`PASS A` .. `PASS guia-rechazada`) |
| **Controles POSIX** (`verify-provision.test.cjs`) | Env `--tmpfs` (`--network none`, `--cap-drop ALL`, `SYNTHETIC_POSIX=1`) | **`13/13` controles aprobados** (`PASS repeat` .. `PASS marker`) |
| **Navegador Chromium OAuth + PKCE** (`run_browser_audit.ps1`) | `lumaaudit141-browser:test`, multiorigen HTTPS (`manager`, `api`, `demo`, `provider`) + abuso receptor + `rehydrate` | **`14/14` escenarios OAuth aprobados**, `BRW_EGRESS_AND_API_AUDIT_OK count=10`, `RECEIVER_ABUSE_GUARD_429_AND_CANONICAL_200_OK`, `FULL_REHYDRATE_RECOVERY_AND_HEALTH_OK` (`61` avisos, `10` auditorías, `8` flujos) |
| **Suite aislada F10.2B.3A** (`test_b3a_stack.ps1` en `b3asynth` + `b3arec`) | `AddEgress`, `EgressUp`, RBAC SQL `egress_mediator`, mTLS `CN=api`, `InstallClientSecret` + `EEXIST`, recreación API sin bajar `receiver`, `OpenAuthWindow`, 10 fallos identidad/API + flujo feliz `held`, `CloseAuthWindow`, caídas Redis/PG, respaldo/rehidratación post-OAuth (`1 6`), `EgressDown` y `EmergencyStop` | **`B3A_FULL_DOCKER_STACK_SUITE_PASSED`** (exit `0`) |
| **Estado comercial vivo** (`lumaescommercial`) | `VerifyClosed` + lectura SQL solo lectura + comprobación de `/run/secrets/client` | `7/7` contenedores `PREPARACION` / `INFRA_INTERNA`, `0` puertos host, `CLIENT_EXISTS=false`, `notices=0`, `flows=0`, `api_audit=0`, `ACTIVE_CONTAINERS=34` |

## 2. Resultados heredados (sin cambios funcionales sobre frontend `apps/web`)

- `60` comprobaciones visuales Playwright sobre interfaces administrativas `v01`–`v18` (aprobadas en `F10.2B.2A.1` / `F10.2B.2B`).
- Validación externa PC y móvil en `https://manager.lumaes.store` y `https://api.lumaes.store` dentro de `ML_MODE=PREPARACION` (`F10.2B.2B`).
