# Lumaes Manager
Plataforma administrativa prevista para el taller de grabado láser de Lumaes. El primer recorrido reúne venta pagada, solicitud autorizada de instrucciones, respuesta del comprador y preparación para grabado. El negocio opera en México, en MXN y con horario America/Mexico_City.

**Estado al 28 de noviembre de 2026.** Base documental inicial. Las carpetas de aplicaciones e infraestructura están reservadas. El sistema ejecutable comenzará en fases posteriores con autorización.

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
