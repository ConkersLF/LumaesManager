# Resultados de regresión tras el último cambio funcional

Todos los resultados siguientes fueron ejecutados y observados **después del último cambio funcional** en el repositorio (`admin.cjs`, `provision.cjs`, `commercial-backup.ps1`, `commercial-control.ps1`, `commercial-provision.ps1`, `respaldar-lumaes-comercial.bat`, `commercial-backup-wizard.ps1`, `package.json`, `scripts/frontend-testing.ps1`, `apps/api/test/commercial-environment.test.ts` y eliminación de `vitest.config.mjs`).

## 1. Suite de respaldo, recuperación diferida, Paso 4 interno y PowerShell 5.1

| Comprobación | Resultado observado | Alcance |
|---|---|---|
| Reconstrucción `lumaescommercial:2a` ([Dockerfile](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/Dockerfile)) | `DONE` (exit `0`, manifest list `sha256:765f6ee5...` / `238ecaa1...`) | Nuevo (post-cambio) |
| Sintaxis AST `6/6` scripts `commercial-*.ps1` y `6/6` flujos `.bat` (`respaldar-lumaes-comercial.bat` + `commercial-backup-wizard.ps1`) | `SYNTAX_OK` (`6/6`) + `BAT_ALL_6_TESTS_PASS_OK` + `BAT_WITH_PREPARE_UP_PASS_OK` | Nuevo (PS 5.1 / CMD) |
| Arranque `--profile prepare`, `VerifyClosed`, sonda TLS borde y SQL viva | `6/6` servicios `healthy`, `Ports={}`, `ML_MODE=PREPARACION`, sonda `UID 65532` (`401`/`403`/`400`/`404`), `PREPARACION \| stopped=false \| gen=1 \| n=0 \| f=0 \| p=0 \| j=0 \| s=0 \| a=0`, `ACTIVE_CONTAINERS=33` | Nuevo (post-cambio) |
| Generación y validación de rutas (`GenerateKey`, límites repo/hermano, relativa, unidad faltante, archivo ausente, ACL `Deny Write`) | `TEST_GENERATE_KEY_DISTINCT_43_OK`, `TEST_PATH_BOUNDARY_AND_SIBLING_OK`, `TEST_MISSING_DRIVE_REJECTED_OK`, `TEST_VERIFY_MISSING_FILE_REJECTED_OK`, `TEST_ACL_READONLY_DEST_REJECTED_OK` | Nuevo (PS 5.1) |
| Respaldo y verificación en `lumb2aprivate` con ruta con espacios y limpieza de BD temporal | `SYNTHETIC_VERIFY_OUTPUT=restored restore_daf755ddb4a59a45 0 748 format=2 schema=37Uij2VTEub9 mode=PREPARACION gen=2 deferred=false`, `size=352197`, `dropped=restore_daf755ddb4a59a45` | Nuevo (PS 5.1) |
| Controles negativos y protección de escritura | `TEST_NO_OVERWRITE_AND_HASH_UNCHANGED_OK`, `wrong_key`, `tampered_box`, `truncated_box`, `TEST_DOCKER_FAILURE_NO_PARTIAL_FILE_OK`, `TEST_CONTROLLED_SPACE_CHECK_OK`, `TEST_CHECK_TUNNEL_NEGATIVE_OK` | Nuevo (PS 5.1) |
| Recuperación completa sintética con `Client Secret` diferido (`b2b2rec` destruida y rehidratada + mTLS) | `DEFERRED_SOURCE_VERIFY=... deferred=true`, `DEFERRED_REHYDRATE_OUT=... deferred=true`, `DEFERRED_RECOVERY_FULL_OK identity_match=true state=1\|true\|DESHABILITADO` | Nuevo (PS 5.1) |
| `13` controles POSIX en `--tmpfs` (`verify-provision.test.cjs`) | `13/13 PASS` (`repeat` .. `marker`) | Nuevo |

## 2. Regresión completa de aplicación (`lumaaudit141`)

Ejecutada íntegramente después del último cambio funcional mediante `scripts/audit-f12.ps1` + `scripts/frontend-testing.ps1` (y cerrada con `-Phase stop` conservando volúmenes):

| Fase | Herramienta / Alcance | Resultado observado | Estado |
|---|---|---|---|
| `compile` (`@lumaes/database generate` + `pnpm -r build`) | Compilación completa monorepo (web + api + worker + packages) | Exit `0` | Nuevo (aprobado) |
| `migrations` (`prisma migrate deploy` + `migrate status`) | `18/18` migraciones Prisma originales intactas | `Database schema is up to date!` | Nuevo (aprobado) |
| `types` (`pnpm -r typecheck`) | `7` proyectos workspace (`tsc --noEmit`) | Exit `0` | Nuevo (aprobado) |
| `lint` (`pnpm lint`) | `eslint apps packages tests` | Exit `0` | Nuevo (aprobado) |
| `suite` (`vitest run --exclude infrastructure/commercial/verify-provision.test.cjs --no-file-parallelism`) | **`42` archivos de prueba / `771` pruebas** (excluyendo únicamente la sonda `--tmpfs` `verify-provision.test.cjs`, validada por separado en los `13` controles POSIX) | **`Test Files 42 passed (42)`, `Tests 771 passed (771)`**, `0` fallos, `0` saltadas, duración `139.09s` | Nuevo (aprobado) |
| `scenarios` (`node /lab/lab.mjs test`) | Los **`79` escenarios históricos** (`A` .. `guia-rechazada`) | **`79/79 PASS`**, exit `0` | Nuevo (aprobado) |

## 3. Distinción con resultados heredados de fases previas

- Los `60` controles visuales Playwright (`f12-visual`), auditorías UI `v01–v18` y los `14` escenarios de navegador Chromium OAuth corresponden a ejecuciones verificadas durante `F10.2B.2A.1` y `F10.2B.2B` (conservadas en esta revisión porque no se alteró código React ni rutas OAuth/proxy).
- No se redujeron aserciones ni se sustituyeron pruebas reales por simulaciones falsas; toda prueba nueva y existente se ejecutó contra contenedores PostgreSQL/Redis/API/Web reales tras el último cambio.
