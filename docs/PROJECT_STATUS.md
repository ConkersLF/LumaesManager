# Memoria operativa · 2026-11-28
Fase actual: 1, arquitectura inicial documental. Se crearon árbol, especificaciones del MVP, modelo lógico, matriz de tecnología, fuentes oficiales, plan de pruebas, 12 diagramas y 14 ADR. Aplicaciones, servicios y migraciones quedan para fases autorizadas posteriores.

## Decisiones y pendientes
El propietario fijó raíz D:, fase documental, infraestructura aislada, Windows local, exclusión temporal de Git y efectos externos desactivados. Diseño propuesto: monolito modular, puertos y adaptadores, outbox, sesiones revocables y archivos privados. Aprobar versiones y ADR; resolver runtime de Prisma, política de confirmación, ventanas de seguimiento, retención y RPO/RTO. Las credenciales y autorización del canal siguen pendientes y solo condicionan pruebas reales. La F2 depende de autorización expresa.

## Registro de intervención
Raíz inicialmente vacía. Archivos nuevos: AGENTS.md, README.md, CHANGELOG.md; bajo docs, REQUIREMENTS, ARCHITECTURE, TECH_STACK, DATABASE, SECURITY, INTEGRATION_MERCADOLIBRE, SIMULATOR, AUTOMATION, UI_UX, DEVELOPMENT, TESTING, DEPLOYMENT, ROADMAP, PROJECT_STATUS, HANDOFF y RISKS (todos .md); decisions/ADR.md y diagrams/ARQUITECTURA.md. Directorios de aplicaciones, paquetes, infraestructura, scripts y pruebas reservados.

Comprobaciones de entorno: raíz efectiva verificada, versiones de host contrastadas con PATH del agente, ocho contenedores existentes enumerados en modo lectura. Fuentes oficiales de Node, frameworks, ORM, gestor, colas y canal consultadas. El [acta](handoff/VERIFICACION.md) registra las verificaciones de cierre. Sin instalaciones ni pruebas de ejecución del producto. Próxima acción recomendada: revisar la [propuesta F2](ROADMAP.md) y elegir runtime antes de fijar dependencias.
