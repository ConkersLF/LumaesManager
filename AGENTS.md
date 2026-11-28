# Instrucciones para Codex y Antigravity

## Actualización vigente · Fase 3

La raíz definitiva para todas las intervenciones es D:\Desarrollo\LumaesManager. Para la fase 3 se autorizaron WireMock, fixtures sintéticos, receptor técnico y pruebas. Usar la CLI del laboratorio y mantener cualquier destino de red dentro del entorno local. Los commits y push siguen a cargo del propietario. [Operación de F3](docs/SIMULATION_SCENARIOS.md).

Lumaes vende productos con y sin grabado en Mercado Libre México. La prioridad es recibir a tiempo instrucciones válidas del comprador. El propietario autorizó la infraestructura local, datos ficticios, aplicaciones de diagnóstico y pruebas de fase 2 en D:\Desarrollo\LumaesManager. Los ADR expresan propuestas salvo las restricciones expresas del propietario.

## Al tomar el turno
1. Comprobar la raíz efectiva. Si difiere, suspender escrituras. Leer [README](README.md), [estado](docs/PROJECT_STATUS.md), [transferencia](docs/HANDOFF.md), [roadmap](docs/ROADMAP.md) y ADR del tema.
2. Identificar fase y autorización expresa. Inspeccionar contenido, acordar un solo editor por archivo y preparar recuperación selectiva antes de cambios importantes.
3. Usar monolito modular con web, API y worker, contratos internos y adaptadores. Consultar [arquitectura](docs/ARCHITECTURE.md), [tecnologías](docs/TECH_STACK.md), [desarrollo](docs/DEVELOPMENT.md), [seguridad](docs/SECURITY.md) y [pruebas](docs/TESTING.md). Documentar y someter cambios de arquitectura.
4. Mantener TypeScript estricto, rutas relativas, entradas validadas y secretos fuera del código. La simulación usa datos ficticios. Efectos externos apagados por defecto. Nunca registrar tokens, instrucciones privadas ni cuerpos completos.
5. Respetar contenedores y almacenamiento ajenos, túneles, Windows y rem.lumaes.store. Trabajar con Git localmente y entregar los cambios para revisión. Los commits requieren autorización expresa. Solo el propietario ejecuta git push y publica en GitHub. Sin instalaciones globales, limpiezas Docker ni copias del proyecto en otra raíz. La fase 1 excluye instalación, ejecución de servicios, código de producto, credenciales y despliegue.
6. Verificar requisitos, enlaces, diagramas y resultados reales. Actualizar estado, transferencia, changelog y documentos afectados en cada intervención. Registrar pendientes y pruebas no ejecutadas. Esperar autorización antes de otra fase.
