# Lumaes Manager

## Actualización vigente · Post-recuperación (2026-12-20)

Plataforma administrativa en monolito modular (`apps/web`, `apps/api`, `apps/worker`) para operación de grabado láser y futura integración controlada con Mercado Libre México, acompañada del entorno comercial aislado en `infrastructure/commercial/`. La base recuperada en `b5e29a8` incorpora hasta el monitor informativo de consumo API (`F13.7.1A`) en ambiente sintético (`ML_MODE=disabled`, `lumaes_test`, `18` migraciones Prisma) y el bloqueo de seguridad `NO-GO` de `F10.2B.3B.3B`.

- **Pruebas privadas locales:** `lumaui102` opera en `https://127.0.0.1:3447/login` mediante `scripts/actualizar-lumaes.bat` (requiere PowerShell 7 / `pwsh.exe` instalado en Windows para el lanzador interactivo; en PowerShell 5.1 directo usar `pnpm.cmd` en lugar de `pnpm.ps1` cuando `ExecutionPolicy` esté `Undefined`). `lumaf12local` sigue pendiente de reconstrucción.
- [Panel comercial](https://manager.lumaes.store/integracion/mercadolibre) · El entorno comercial `lumaescommercial` funciona en `PREPARACION` con siete contenedores, sin puertos publicados en Windows, sin autorización vinculada y con el Client Secret diferido. La raíz del dominio devuelve 404 por diseño. El panel requiere Cloudflare Access y autenticación OWNER.
- **Documentación operativa actualizada:** consultar [estado](docs/PROJECT_STATUS.md), [transferencia](docs/HANDOFF.md), [roadmap](docs/ROADMAP.md) y [desarrollo](docs/DEVELOPMENT.md).

## Actualización vigente · Fase 3

El simulador local ya está disponible. Desde la raíz: `node scripts/simulator.mjs start`, `node scripts/simulator.mjs run B` y `node scripts/simulator.mjs status`. El host de desarrollo expone http://127.0.0.1:8085/sim/info. [Escenarios y resultados](docs/SIMULATION_SCENARIOS.md).

Plataforma administrativa prevista para el taller de grabado láser de Lumaes. El primer recorrido reúne venta pagada, solicitud autorizada de instrucciones, respuesta del comprador y preparación para grabado. El negocio opera en México, en MXN y con horario America/Mexico_City.

**Versión 0.1.0 · fase 2.** Web de estado, API de diagnóstico, worker, PostgreSQL y Redis operan en Docker. Desde PowerShell en la raíz, ejecutar `./scripts/manage.ps1 start`. Abrir http://127.0.0.1:3000 o Swagger en http://127.0.0.1:3001/docs. Para detener únicamente el proyecto, ejecutar `./scripts/manage.ps1 stop`. Consultar el [manual de operación y verificación](docs/FASE_2.md).

| Directorio | Uso |
|---|---|
| apps/web, api, worker | Interfaz Next.js, API NestJS y tareas asíncronas |
| packages | Persistencia PostgreSQL, configuración, UI, contratos y adaptador de Mercado Libre |
| infrastructure | Compose aislado, WireMock local y proxy futuro |
| tests, scripts | Pruebas y utilidades futuras |
| docs | Requisitos, diseño, operación, decisiones y diagramas |

## Primera lectura
Abrir la raíz definitiva en Windows y leer [instrucciones](AGENTS.md), [estado](docs/PROJECT_STATUS.md) y [transferencia](docs/HANDOFF.md). Para revisar el diseño basta un lector Markdown con soporte Mermaid. El desarrollo posterior requerirá Docker con WSL 2, pnpm y un runtime validado en [tecnologías](docs/TECH_STACK.md).

Seguir [requisitos](docs/REQUIREMENTS.md) → [arquitectura](docs/ARCHITECTURE.md) → [datos](docs/DATABASE.md) → [automatización](docs/AUTOMATION.md). Consultar [plan de fases](docs/ROADMAP.md) y [registro de cambios](CHANGELOG.md).
