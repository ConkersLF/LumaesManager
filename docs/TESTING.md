# Estrategia de pruebas

## Auditoría independiente del cierre transaccional `F10.2B.3B.3C` · 2026-12-21

- **Pruebas ejecutadas directamente por Antigravity (sin modificar código comercial):**
  - **`7/7` recorridos `scripts/run-close-3c.ps1`** sobre `lumaescommercial:3c-close-01` (`None` `103.40 s`, `Operators` `25.24 s`, `api` `33.06 s`, `egress` `21.26 s`, `Stop` `29.40 s`, `Expiry` `32.68 s`, `Persistence` `30.80 s`, `REHYDRATED_CLOSED_3_LINKS`, tras retirar `12` redes virtuales puente `lc3*` huérfanas detenidas sin borrar volúmenes al saturarse las `31` subredes por defecto de Docker en el primer `Operators`).
  - **`10/10` sondas PostgreSQL 18 real (`lc3probe01`):** concurrencia CTE (`T10`), rechazo `correlationId`/`NULL` en `egress.cjs` (`T11`), rechazo OAuth sintético real `identity_mismatch` (`T13_1`) y pre-token `policy_mismatch` (`T13_2`), escenarios `ttl_expired` (`T12_1..4`) y bloqueo `STOP` post-`1+1` (`T15`); más **`4/4` sondas PowerShell 5.1** (`Mutex` entre proyectos, `AbandonedMutexException`, contrato `Read-DrainReport`, bloqueo `EgressDown` tras `STOP`).
  - **Vitest y análisis estático:** agregada [`apps/api/test/oauth-close-audit-3c.test.ts`](../apps/api/test/oauth-close-audit-3c.test.ts) (`4` pruebas), aprobadas **`3/3` suites / `18/18` pruebas** (`oauth-close-audit-3c`, `oauth-candidate-audit-3c`, `oauth-granular-audit-3c`), `pnpm.cmd typecheck` (`0`) y `pnpm.cmd lint` (`0`). Inventario acumulado total: **`47` archivos / `841` pruebas** (conservando heredadas `823` en `44` archivos, `79` WireMock, `13` POSIX, `100` ciclos schedule, `60` concurrentes y `60` visuales).

## F10.2B.3B.3C · Cierre transaccional · 2026-12-21

[Corrección focalizada](auditoria/f10-2b-3b-3c-desbloqueo-oauth/correccion-cierre-transaccional/resumen.md). Se bloquean transiciones Docker ante conciliación pendiente por ventana y flujo. 837 pruebas Vitest y siete recorridos adicionales. Aprobada con observaciones en laboratorio. Operación bloqueada, H-07 y revisión independiente pendientes. NO-GO comercial. Instalación detenida, sin vinculación acreditada.

## Remediación final previa a preparación operativa OAuth F10.2B.3B.3C · 2026-12-21

- **Suite negativa y de seguridad ampliada:** Reutilizadas e integradas en [`oauth-candidate-audit-3c.test.ts`](../apps/api/test/oauth-candidate-audit-3c.test.ts) (`6` bloques integrales cubriendo paridad Compose/scripts, asimetría y deriva mTLS, latencia `4700` ms dentro de `8000` ms, JSON duplicado/Unicode, rechazos determinísticos, lector CLI `--held`, bloqueo `rekey`, cierre conciliado, `STOP` y bloqueo de rutas comerciales/`F13`), manteniendo [`oauth-granular-audit-3c.test.ts`](../apps/api/test/oauth-granular-audit-3c.test.ts) (`8/8`) y [`commercial-environment.test.ts`](../apps/api/test/commercial-environment.test.ts) (`52/52`).
- **Ejecución completa verificada tras el último cambio funcional:** `pnpm.cmd build` (`0`), `pnpm.cmd typecheck` (`0`), `pnpm.cmd lint` (`0`), **`46/46` archivos / `837/837` pruebas Vitest** aprobadas en Linux `lumaaudit155` (`0` omitidas, `0` fallidas; `--exclude infrastructure/commercial/verify-provision.test.cjs --no-file-parallelism`), **`79/79` escenarios WireMock** aprobados (`node /lab/lab.mjs test`), **`13/13` controles POSIX** en la imagen nueva `lumaescommercial:3c-identity-remediacion-02` (`sha256:78ed5010...`), **`scripts/verify-identity-3c.cjs`** y laboratorio multi-proceso mTLS + CLI `scope-review.cjs --held` + `Rehydrate` completo (`stopped=true`, `DESHABILITADO`) + `3/3` bloqueos PowerShell (`run-e2e-rem02.ps1`). Las **`60` comprobaciones visuales generales** permanecen heredadas al no modificarse UI. Ver [`resultados-regresion.md`](auditoria/f10-2b-3b-3c-desbloqueo-oauth/remediacion-final/resultados-regresion.md).

## Auditoría independiente de candidata OAuth F10.2B.3B.3C · 2026-12-21

- **Nuevas pruebas independientes añadidas en testing:** `4` pruebas en [`apps/api/test/oauth-candidate-audit-3c.test.ts`](../apps/api/test/oauth-candidate-audit-3c.test.ts) (elevando inventario total a **`835` pruebas en `46` archivos**, junto a `831` heredadas de Codex en `45` archivos).
- **Ejecución directa en auditoría:** `pnpm.cmd typecheck` (`0`), `pnpm.cmd lint` (`0`), `12/12` en Windows (`oauth-candidate-audit-3c` + `oauth-granular-audit-3c`) + `17 passed | 35 skipped (52)` portables en `commercial-environment.test.ts`, **`4/4` archivos / `112/112` pruebas en `lumaaudit155`** (`52` comercial + `8` remediación + `4` nueva candidata + `48` market), `13/13` POSIX en `lumaescommercial:3c-identity-49421b6-01`, `scripts/verify-identity-3c.cjs` en Postgres aislado (`VERIFY_IDENTITY_3C_EXIT=0`) y laboratorio multi-proceso mTLS / carreras / `rekey` block / `Rehydrate` completo (`FULL_REHYDRATE_E2E_EXIT=0`). Se conservan como heredadas las `723` pruebas Vitest restantes, `build`, `79` escenarios WireMock, `monitor.cjs` y `60` visuales generales.

## F10.2B.3B.3C · Candidata de identidad restringida · 2026-12-21

[Informe y evidencias](auditoria/f10-2b-3b-3c-desbloqueo-oauth/resumen.md). GO condicionado solo en laboratorio. Se validaron 831 pruebas y el recorrido 1+1 con Backup y Verify cerrados. La excepción está desactivada por defecto. Solo una revisión independiente y autorización expresa permitirían sustituir la exigencia de conocer cada scope antes de identificar al vendedor. Se conserva el NO-GO comercial. Se observaron siete contenedores comerciales detenidos, sin intervención.

## Remediación F10.2B.3B.3C · Regresión post-cambios (2026-12-20)

Evolución trazable de la suite Vitest en pruebas unitarias/integración (excluyendo `verify-provision.test.cjs` de ejecución POSIX dedicada):
- **Histórico previo al formateo:** `44` archivos / `811` pruebas.
- **Recuperación Codex (`49421b6`):** `44` archivos / `819` pruebas.
- **Post-auditoría independiente (`auditoria-independiente-3c`):** `45` archivos / `825` pruebas (`+6` en `oauth-granular-audit-3c.test.ts`; `213` ejecutadas directamente y `612` heredadas).
- **Total efectivo tras esta remediación:** **`45` archivos / `827` pruebas aprobadas en Linux (`lumaaudit155`)** (`+2` ampliaciones negativas en `oauth-granular-audit-3c.test.ts`, alcanzando `8/8` en ese archivo y `48/48` en `commercial-environment.test.ts`), además de:
  - Build (`BUILD_EXIT=0`), `typecheck` (`TYPECHECK_EXIT=0`), `lint` (`LINT_EXIT=0`) y subconjunto portable PowerShell (`17 passed | 31 skipped` en `commercial-environment.test.ts` + `8/8` independientes).
  - `79/79` escenarios históricos WireMock (`SCENARIOS_EXIT=0`) y `monitor.cjs` (`60` efectos concurrentes, `100` ciclos schedule, `errors: 0`, Chromium OAuth).
  - `13/13` controles POSIX en `--tmpfs --network none` sobre imagen separada `lumaescommercial:f10-2b-3b-3c-remediacion`.
  - Recuperación/rotación `rekey`/`backup`/`rehydrate` en sandbox aislado `lumaremed3c` (destruido al finalizar).
  - Se conservan heredadas las `60` comprobaciones visuales generales de UI al no modificar frontend (`apps/web`), manteniendo documentado como menor visual diferido el pendiente de `favicon`.

## Actualización vigente · Post-recuperación (2026-12-20)

La verificación actual sobre entorno privado de testing (`lumaaudit155`, `lumaui102`, `lumaes-manager-test-f03`) abarca:
- **Compilación y análisis estático:** `pnpm build` (`@lumaes/database generate` sobre `18` migraciones Prisma + `7` paquetes), `pnpm typecheck` y `pnpm lint` (`0` errores).
- **Suite Vitest (`44` archivos / `811` pruebas):** `vitest run --exclude infrastructure/commercial/verify-provision.test.cjs --no-file-parallelism` contra PostgreSQL y Redis de testing (`lumaes_test`), incluyendo pruebas de contratos comerciales (`commercial-environment.test.ts`), procesamiento sintético (`F13.1`/`F13.2`) y monitor de consumo (`api-usage.test.ts`, `api-usage-monitor.test.ts`).
- **Laboratorio y concurrencia:** `node /lab/lab.mjs test` (`79` escenarios WireMock) y `scripts/monitor.cjs` (OAuth entre sitios en Chromium y ensayo de concurrencia de `60` efectos sintéticos).
- **Interfaz y borde TLS:** `scripts/f12-visual.cjs` (`60` comprobaciones en Chromium `1366x768` y `390x844`, claro/oscuro) y comprobaciones `503 unavailable` ante caída controlada de `api`.
- **Controles POSIX comerciales:** `infrastructure/commercial/verify-provision.test.cjs` (`13` comprobaciones ejecutadas en contenedor desechable `--network none` con `--tmpfs`).
- **Validación comercial posterior** · `VerifyClosed` comprobó PREPARACION y cero puertos publicados. Sin sesión, el panel redirigió a Access (302). El propietario confirmó la vista de preparación tras autenticarse. Las raíces del panel y de la API devuelven 404 tras pasar los controles aplicables. No se inició OAuth.

## Actualización vigente · Fase 3

El comando `node scripts/simulator.mjs --testing test` ejecuta el catálogo de 74 escenarios contra WireMock y Nest. El comando de regresión de F2 mantiene sus 10 pruebas. Ver [evidencia y limitaciones](SIMULATION_SCENARIOS.md).


Para F2 usar `./scripts/manage.ps1 start -Environment testing` y `./scripts/manage.ps1 test -Environment testing`. Esto crea un proyecto Compose separado, credenciales propias y volúmenes independientes. La [evidencia de ejecución](FASE_2.md) incluye fallos iniciales y las pruebas de recuperación.
Cada fase valida su propio alcance. La fase documental se comprueba con inventario, enlaces locales, revisión cruzada de contratos, estados y decisiones; no acredita que una aplicación funcione.

| Capa | Preparación y herramienta futura | Criterio observable |
|---|---|---|
| Unidad | Vitest, reloj y puertos inyectables | RF-002/004/005: matriz de línea pagada, cancelada, mixta, desconocida y pausa |
| Integración | PostgreSQL y Redis desechables con Testcontainers; Prisma real | RNF-002: caída entre commit y cola y entre envío y registro; intención única al competir workers |
| Contrato | Fixtures sanitizados y WireMock; validar esquemas internos por adaptador | RF-001/006: cuenta, referencias, nulos, permisos inciertos, error temporal y ambiguo |
| E2E | Playwright en móvil y escritorio, usuarios ficticios, escenario reproducible | RF-007/008/014: venta → respuesta → confirmación de revisión → cola; operador sin permiso recibe denegación |
| Accesibilidad | Teclado, lector, contraste, zoom, temas y ancho estrecho | RNF-004: completar recorrido sin pérdida de foco ni datos ocultos |
| Rendimiento | k6 en entorno aislado con ráfagas y cola atrasada | Medir p50/p95/p99 de callback y REST, tasa de error y tiempo de drenaje; registrar volumen, hardware y límites |
| Operación | Restaurar backup y reiniciar worker/Redis en laboratorio | RNF-002/006: ventas y adjuntos íntegros; inciertos retenidos para revisión |

F2 comprueba esquema, restricciones, health y restauración mínima. F3 valida aislamiento y escenarios de [simulación](SIMULATOR.md). F4–6 cubren recorrido prioritario y efectos simulados. F7 prueba reservas concurrentes y cancelaciones. F8 verifica desconexión y caché privada excluida. F9 usa pruebas autorizadas y revisión de políticas. F10 reúne regresión, seguridad, carga y recuperación. F11 verifica salud postdespliegue y reversión. F12 verifica autenticación y contratos en dispositivos.

Faker con semilla registrada, sin importar ventas reales. Fixtures pequeñas, incluyendo cambio de fecha UTC/México y pedidos compartidos. BD/cola por corrida, sin nombres de recursos externos. Registrar versión, semilla, tiempos y evidencia saneada por fallo. No promover con fuga de datos, envío sin permiso, duplicado demostrado ni restauración fallida.
