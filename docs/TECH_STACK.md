# Selección tecnológica y compatibilidad
Consulta documental del 2026-11-28. Las ramas son candidatas. La instalación reproducible, los pares exactos y los binarios nativos se validarán en F2 antes del lockfile. La sesión de Codex resuelve Node 24.22.3 y pnpm 11.25.0; Windows tiene Node 26.13.1, npm 11.20.0 y pnpm 10.34.9. Comprobar ruta y versión en cada proceso.

| Uso | Versión o criterio propuesto | Evidencia, dependencia y decisión |
|---|---|---|
| Base: Node, TypeScript estricto | Node 24 LTS aislado como alternativa para F2; TS 5.x ≥5.4 compatible con el conjunto | Node 26 local confirmado. Prisma 7 enumera 20.19, 22.12 y 24 por rama; falta 26. Validar una rama de Prisma con soporte explícito para 26 o aprobar el runtime aislado. Sin cambio global. [Node](https://nodejs.org/en/about/previous-releases) · [Prisma](https://www.prisma.io/docs/orm/v7/reference/system-requirements) |
| Base: pnpm Workspaces | 10.34.9 candidato | La matriz incluye Node 24 y 26; fijar gestor y verificar que Codex usa el binario elegido. [pnpm](https://pnpm.io/installation) |
| Web: Next, React | 16.x y 19.x candidatos | Next publica un mínimo de Node 20.9; verificar peers, compilación y arranque en Windows/Linux. [Instalación](https://nextjs.org/docs/app/getting-started/installation) |
| API: Nest, Fastify, OpenAPI/Swagger | Nest 11.x, Fastify 5.x; versión del plugin según peers | La guía relaciona los dos mayores y Node 20+; validar plugins y serialización. [Migración](https://docs.nestjs.com/migration-guide) |
| Datos: Prisma y PostgreSQL | ORM 7.x, PostgreSQL 18.x candidato en contenedor propio | Verificar matriz de servidor, driver, OpenSSL, generación y migración en la imagen destino; alternativa SQL parametrizado si ORM resulta inadecuado |
| Colas: Redis y BullMQ | Redis 7.x candidato y BullMQ 5.x | Mínimo de Redis publicado 6.2; validar scripts, reentrega, memoria sin expulsión y compatibilidad del cliente Node. [BullMQ](https://docs.bullmq.io/guide/redis-tm-compatibility/) |
| UI en F4 | Tailwind 4.x, shadcn/ui, TanStack Query 5/Table 8, React Hook Form 7, Zod 4 candidatos | Estilos, componentes accesibles, datos remotos, tablas y formularios. Verificar compilador CSS, peers de React y resolver de Zod. Versiones exactas pendientes |
| Indicadores y estado | Apache ECharts a demanda; Zustand opcional | Cargar gráficos al abrir indicadores. Estado local/URL inicialmente; incorporar store solo para estado transversal de cliente demostrado |
| Operación | Docker Engine 29.9.2 y Compose 5.6.1 detectados; WireMock 3.x candidato; Caddy 2.x futuro | Procesos externos a Node. Verificar etiquetas, arquitecturas, licencia y digest antes de descargar |
| Observabilidad | Pino con redacción; OpenTelemetry gradual | Versiones pendientes según plugins Fastify/Nest; instrumentar primero logs y métricas |
| Calidad | Vitest, Playwright, Testcontainers, Faker.js, ESLint y Prettier; k6 en rendimiento | Sin versiones fijadas: validar engines, binarios de navegador, acceso Docker restringido y ejecución Windows/Linux. Semillas fijas; k6 proceso independiente |
| Futuras u opcionales | PWA, React Native/Expo, SSE, Turborepo | Validar SDK nativo en F12. Turborepo solo si medir tiempos justifica caché adicional. SSE si el sondeo incumple frescura |

En F2 registrar por paquete versión, engines, peers, soporte del fabricante y resultado de instalación congelada, compilación estricta y pruebas mínimas. Un mínimo declarado no certifica la combinación completa. Resolver incompatibilidades sin forzar peers ni modificar la máquina del propietario.
