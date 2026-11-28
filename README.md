# Lumaes Manager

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
