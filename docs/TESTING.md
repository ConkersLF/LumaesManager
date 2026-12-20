# Estrategia de pruebas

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
