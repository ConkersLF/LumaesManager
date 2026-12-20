# Selección tecnológica y compatibilidad

## Actualización vigente · Post-recuperación (2026-12-20)

Inventario observado en la estación Windows tras la reinstalación del 20 de diciembre de 2026:
- **Runtime y gestores:** Node.js `v24.22.3`, `pnpm.cmd 10.34.9`, `npm.cmd 11.19.1` (nota: en Windows PowerShell 5.1 sin `ExecutionPolicy` habilitada para scripts locales, invocar `pnpm.cmd` en lugar de `pnpm` / `pnpm.ps1`).
- **Contenedores y WSL 2:** Docker Desktop `4.103.0` (`249122`), Docker Engine `29.10.2`, CLI `29.10.2`, WSL `2` (`docker-desktop` `Running`). El entorno comercial utiliza `lumaescommercial:2a` y el conector fijado por digest en Compose. El conector de Guacamole es independiente.
- **Herramientas reservadas ya integradas en contenedores de prueba:** Playwright (`playwright-core@1.57.0`) y Chromium headless en `infrastructure/docker/Dockerfile.monitor`, WireMock `3.13.2` y `cloudflare/cloudflared` (por digest). PowerShell 7 (`pwsh.exe`) no figura preinstalado en el sistema operativo reinstalado; su instalación queda sujeta a autorización del propietario si se utiliza `scripts/actualizar-lumaes.bat`.

## Actualización vigente · Fase 3

WireMock 3.13.2, imagen oficial fijada por digest. El generador usa JavaScript ESM y el adaptador TypeScript se ejecuta con el soporte nativo de Node 24. Se reutilizan NestJS, Prisma y BullMQ ya instalados. [Estado en WireMock](https://wiremock.org/docs/stateful-behaviour/).


## Versiones ejecutadas en F2

Node 24.22.3, pnpm 10.34.9, TypeScript 5.9.3, Next 16.4.6, React/DOM 19.3.1, Nest 11.2.12, Fastify 5.12.8, Swagger 11.4.8, Prisma/adapter-pg 7.10.1, PostgreSQL 18.7, Redis 7.4.12, BullMQ 5.81.6, Tailwind 4.3.5, Vitest 4.1.12, ESLint 10.16.0 y Prettier 3.10.1. Lockfile con peers estrictos, imágenes base por digest. Compilación y pruebas en Linux/amd64 bajo Docker Desktop. Compose 5.6.1 y Engine 29.9.2. Las herramientas de fases posteriores siguen sin instalar. [Prisma](https://www.prisma.io/docs/orm/v7/reference/system-requirements) · [Nest](https://docs.nestjs.com/migration-guide) · [BullMQ](https://docs.bullmq.io/guide/connections) · [Vitest](https://vitest.dev/guide/)

### Herramientas reservadas
Playwright documenta Node 24 y Debian 12; el navegador y sus binarios quedarán para las pruebas de interfaz. k6 utiliza su propio runtime. Testcontainers y Faker se evaluarán con sus versiones concretas cuando se requieran creación dinámica de recursos y generación masiva de casos. En F2 el entorno Compose independiente y la semilla pequeña cubrieron esas necesidades. [Playwright](https://playwright.dev/docs/intro) · [k6](https://grafana.com/docs/k6/latest/using-k6/modules/)

## Evaluación inicial de F1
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
