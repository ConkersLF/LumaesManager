# Informe de fase 2 · Lumaes Manager 0.1.0
28 de noviembre de 2026. Entrega de desarrollo local sobre Windows con contenedores Linux. La interfaz de estado, API y worker compilan con TypeScript estricto, se comunican en Docker y procesan exclusivamente datos sintéticos. La integración de Mercado Libre está deshabilitada.

## Operación desde la raíz
Usar PowerShell en D:\Desarrollo\LumaesManager. Windows conserva Node 26.13.1. El inicio genera .env con claves aleatorias de 256 bits en la primera ejecución y conserva esos valores en arranques posteriores. Mantenerlos junto con los volúmenes correspondientes. Si falta .env de un entorno ya provisionado, recuperar sus claves antes de arrancar.

| Acción | Comando |
|---|---|
| Validar configuración y puertos | `./scripts/manage.ps1 validate` |
| Construir, migrar, iniciar y sembrar | `./scripts/manage.ps1 start` |
| Consultar salud / registros | `./scripts/manage.ps1 status` / `./scripts/manage.ps1 logs` |
| Aplicar migraciones nuevas / repetir semilla | `./scripts/manage.ps1 migrate` / `./scripts/manage.ps1 seed` |
| Iniciar suite aislada | `./scripts/manage.ps1 start -Environment testing` |
| Ejecutar tipos, ESLint y Vitest | `./scripts/manage.ps1 test -Environment testing` |
| Detener el ambiente de pruebas | `./scripts/manage.ps1 stop -Environment testing` |
| Detener desarrollo conservando volúmenes | `./scripts/manage.ps1 stop` |
| Crear copia PostgreSQL en backups/ | `./scripts/manage.ps1 backup` |
| Restaurar en una BD nueva de nombre aleatorio | `./scripts/manage.ps1 restore -BackupFile .\backups\NOMBRE.dump` |
| Comparar restauración con desarrollo en reposo | `./scripts/verify-restore.ps1 -Database restore_IDENTIFICADOR` |

La restauración verifica el SHA-256, exige un archivo en backups/, crea un destino nuevo y aplica el archivo en una transacción. La comparación posterior enumera todas las tablas públicas y contrasta cantidad y huella del conjunto de filas ordenadas por su hash. Ejecutarla antes de cambiar el origen. Las copias de esta fase contienen datos ficticios y se guardan localmente; respaldos de producción requerirán cifrado, custodia de claves y almacenamiento independiente.

## Topología y acceso
| Servicio | Entrada local | Función y verificación |
|---|---|---|
| web | http://127.0.0.1:3000 | Next consulta la API desde el servidor y muestra versión, ambiente y disponibilidad |
| api | http://127.0.0.1:3001/docs | Swagger y OpenAPI de diagnóstico; /health/live y /health/ready con correlación |
| worker | Interna | Procesa exclusivamente probe, reintentos limitados, salud por pulso y conexión Redis |
| postgres | 127.0.0.1:5434 | PostgreSQL 18.7, UTF8, UTC, volumen pgdata |
| redis | 127.0.0.1:6380 | Redis 7.4.12, AOF everysec, 128 MiB y noeviction, volumen redisdata |
| localhost | Cuatro puertos anteriores | Puente TCP a cuatro destinos fijos; mantiene web, API, worker y datos en la red interna |
| migrate | Proceso efímero | Aplica Prisma con rol de migración; el rol de aplicación solo recibe DML sobre las tablas del dominio |

Los contenedores estables se llaman lumaes-manager-{servicio}-1; cada uno posee health check. El proyecto mantiene las redes lumaes-manager_private (interna) y lumaes-manager_local (acceso del puente) y los volúmenes lumaes-manager_pgdata y lumaes-manager_redisdata. Los recursos homólogos de testing usan el prefijo lumaes-manager-test, credenciales diferentes y cero puertos publicados al host. El puerto 8085 queda reservado. Reinicio unless-stopped para respetar paradas manuales; 25 segundos para apagado ordenado, logs JSON rotados en tres archivos de 5 MiB.

Desde el pgAdmin existente, registrar una conexión con host **host.docker.internal**, puerto **5434**, base **lumaes**, usuario **lumaes_app** y la contraseña local APP_DB_PASSWORD. Con un cliente nativo de Windows usar 127.0.0.1. Se comprobó con pg_isready desde un cliente temporal en la red local del proyecto que host.docker.internal:5434 acepta conexiones. El registro en la interfaz de pgAdmin queda a cargo del propietario.

## Aplicaciones y persistencia
Paquetes compartidos de configuración, contratos, logs y datos. El lockfile y los manifiestos fijan versiones; Node, PostgreSQL y Redis se referencian por digest. Se comprobó la instalación congelada con peers estrictos. [Matriz y fuentes](TECH_STACK.md).

La migración **202611280001_foundation** implementa Business, User, Role, Permission, UserRole, RolePermission, IntegrationAccount, Product, Listing, SaleOrder, OrderLine, IncomingEvent e IdempotencyRecord. Se usan FK por ámbito de cuenta, importes decimal(14,2), timestamps con zona y checks de cantidad/precio. Unicidad de pedido por cuenta/referencia, de evento por cuenta/clave conocida, y de operación por cuenta/finalidad/clave. Eventos sin identificador confiable pueden coexistir. La semilla repetible incluye negocio, vendedor ficticio, producto, publicación, pedido y partida; el rol de aplicación no puede crear el esquema. No hay cuentas activas de compradores ni credenciales del canal.

## Evidencias de aceptación
| Prueba ejecutada | Resultado |
|---|---|
| Inspección de puertos iniciales y Compose config | 3000, 3001, 5434, 6380 y 8085 libres antes del primer arranque. Configuraciones dev/test aceptadas |
| Compilaciones | Generación del cliente Prisma, cuatro paquetes, Nest, worker y next build completados |
| Diagnóstico | Seis servicios saludables en desarrollo. HTTP 200 desde Windows para web, readiness y Swagger. Liveness y documento OpenAPI probados también dentro de la red |
| Calidad y comunicación | TypeScript y ESLint aprobados. Diez casos Vitest aprobados en desarrollo y repetidos en testing: cinco de datos/configuración y cinco de diagnóstico HTTP y cola |
| Datos | Migración en BD de desarrollo y en BD limpia de testing. Semilla repetida. Inserciones concurrentes de pedido y de aviso: un ganador y un rechazo P2002 para cada clave; FK sin cuenta rechazada con P2003 |
| Colas | Éxito al primer intento, éxito al segundo tras fallo y fallo definitivo al tercero. Worker detenido: trabajo 4 quedó waiting; al arrancarlo pasó a completed en un intento |
| Persistencia | Tras reiniciar solo PostgreSQL y Redis de desarrollo, reaparecieron las seis señales de salud, la tarea 4 completada y la misma huella de todas las tablas |
| Backup y restauración | Dump de 33 490 bytes. SHA-256 9B3F4F8F13357C6ED42F5781CB833B81C0410AA6290D804B3BA938FD72A079A6. Restauración en restore_6e13adf8bb3a4b7aa75f79dbed253607. Coincidencia de las 14 tablas, incluida la de Prisma |
| Aislamiento | La tabla de rutas de la API contiene solo la subred interna, sin ruta por defecto. El runtime rechaza ML_MODE=real. El entorno de pruebas utiliza otro proyecto y otros volúmenes |
| Git | Siete documentos modificados al iniciar. Se conservaron, no se alteró el índice ni el historial. Ignorados .env, .env.testing, backups/ y .local/. Diff revisable en Windows |

### Incidencias observadas
El primer intento de migración quiso crear public con un rol que carecía de permiso para crear esquemas. Se verificó que solo existía la tabla de control de Prisma, se marcó ese intento como revertido y se quitó la instrucción redundante. La migración posterior pasó en ambos ambientes. En red interna Docker Desktop omitió los bindings al host; se agregó el puente local. BullMQ devolvió 503 mientras el productor omitía esperar la conexión; al respetar la disponibilidad del cliente pasaron readiness y pruebas de cola.

Los ocho contenedores ajenos conservan sus IDs, estado running y contador de reinicios 0. Los IDs abreviados iniciales y finales fueron jboss81 38f86dc228a1, cloudflared c0f429cde005, guacamole 758fbd76ec81, postgres_waiter e4ea226413e4, guacamole-db 5ebb0d4b38bf, guacd 7b7f6d8278c4, pgadmin 2d1a87df684b y postgres18 3e87d5f160a5. Sus timestamps de arranque pasaron todos de 14:49:31 UTC a 19:39:55 UTC entre las dos sesiones. La causa de ese cambio colectivo no se verificó. Los comandos del proyecto no administraron esos servicios. La evidencia confirma identidad y estado final, no continuidad ininterrumpida.

## Límites y siguiente fase propuesta
Swagger, diagnóstico y la pantalla de estado están destinados a desarrollo. Los datos de prueba no demuestran rendimiento comercial ni resiliencia ante pérdida de disco. Playwright, Testcontainers, Faker y k6 quedan para las fases que necesitan navegador, aprovisionamiento dinámico, generación masiva o carga. Vitest y Compose ejercitaron los servicios reales en esta fase.

F3 requiere autorización expresa. Propuesta: (1) definir puertos internos de lectura de venta, conversación y elegibilidad; (2) introducir WireMock en red interna con fixtures reproducibles, reloj y semilla; (3) probar pago pendiente, venta mixta, duplicados y eventos desordenados; (4) simular 401/403/429/500, desconexión y resultado incierto; (5) demostrar que el adaptador usa únicamente el simulador y que el laboratorio está excluido de producción. Cierre con pruebas de contrato, resultados reproducibles, ADR afectados y transferencia al propietario.

## Inventario real de archivos del repositorio
Rutas relativas a la raíz. Se excluyen .git, archivos de entorno locales, respaldos y cachés. Los directorios reservados vacíos de fases futuras permanecen en el disco. Git registra los archivos contenidos.

```text
.dockerignore
.editorconfig
.env.example
.gitattributes
.gitignore
.prettierrc.json
apps/api/package.json
apps/api/src/main.ts
apps/api/tsconfig.json
apps/web/app/layout.tsx
apps/web/app/page.tsx
apps/web/app/styles.css
apps/web/next-env.d.ts
apps/web/package.json
apps/web/postcss.config.mjs
apps/web/tsconfig.json
apps/worker/package.json
apps/worker/src/main.ts
apps/worker/tsconfig.json
compose.yaml
docs/FASE_2.md
eslint.config.mjs
infrastructure/docker/Dockerfile
infrastructure/docker/compose.testing.yaml
infrastructure/docker/init.sql
infrastructure/docker/localhost.mjs
package.json
packages/config/package.json
packages/config/src/index.ts
packages/config/tsconfig.json
packages/contracts/package.json
packages/contracts/src/index.ts
packages/contracts/tsconfig.json
packages/database/package.json
packages/database/prisma.config.ts
packages/database/prisma/migrations/202611280001_foundation/migration.sql
packages/database/prisma/migrations/migration_lock.toml
packages/database/prisma/schema.prisma
packages/database/src/index.ts
packages/database/src/seed.ts
packages/database/test/foundation.test.ts
packages/database/tsconfig.json
packages/shared/package.json
packages/shared/src/index.ts
packages/shared/tsconfig.json
pnpm-lock.yaml
pnpm-workspace.yaml
scripts/fingerprint.sql
scripts/manage.ps1
scripts/verify-restore.ps1
tests/integration/diagnostics.test.ts
tsconfig.base.json
AGENTS.md
CHANGELOG.md
README.md
docs/ARCHITECTURE.md
docs/AUTOMATION.md
docs/DATABASE.md
docs/DEPLOYMENT.md
docs/DEVELOPMENT.md
docs/HANDOFF.md
docs/INTEGRATION_MERCADOLIBRE.md
docs/PROJECT_STATUS.md
docs/REQUIREMENTS.md
docs/RISKS.md
docs/ROADMAP.md
docs/SECURITY.md
docs/SIMULATOR.md
docs/TECH_STACK.md
docs/TESTING.md
docs/UI_UX.md
docs/decisions/ADR.md
docs/diagrams/ARQUITECTURA.md
docs/handoff/VERIFICACION.md
```
