# Entorno y procedimiento

## Actualización vigente · Post-recuperación (2026-12-20)

- **Prerrequisito de unidad `D:`:** desbloquear BitLocker en la unidad `D:` antes de iniciar Docker Desktop; de lo contrario los montajes desde Windows (como `infrastructure/docker/init.sql`) fallan o se montan como directorios vacíos.
- **Invocación en PowerShell 5.1:** si la política de ejecución de scripts está en `Undefined`, invocar `pnpm.cmd` en lugar de `pnpm`. Para `scripts/actualizar-lumaes.bat`, `scripts/lumaes-local.ps1` requiere PowerShell 7 (`pwsh.exe`).
- **Estado de entornos privados propios tras recuperación:** `lumaui102` activo (`127.0.0.1:3447`, `lumaes_test` con `f1371a.sql` y `54` pedidos sintéticos), `lumaaudit155` y `lumaes-manager-test-f03` recuperados y detenidos en reposo; `lumaf12local`, `lumareg102` y `lumaes-manager` pendientes de reconstrucción Docker (no recrear sin autorización y plan de custodia).
- **Comercial** · Primero comprobar Docker y la unidad D desbloqueada. Ejecutar desde la raíz `powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/commercial-control.ps1 -Action VerifyClosed`. No repetir el aprovisionamiento para reiniciar. Abrir el [Panel comercial](https://manager.lumaes.store/integracion/mercadolibre) y comprobar que Conectar siga deshabilitado.
- **Proyectos Docker ajenos protegidos en la estación actual:** `postgresql` (`postgres18` en `127.0.0.1:5433`, `pgadmin` en `9991`), `jboss` (`jboss81` en `8091`/`9990`, `postgres_waiter`) y `guacamole` (`guacamole` en `9992`, `guacamole-db`, `guacd`, `cloudflared` para `rem.lumaes.store`). Prohibido detenerlos o alterar sus volúmenes y redes.

## Actualización vigente · Fase 3

El script multiplataforma `node scripts/simulator.mjs` (también `pnpm sim`) controla el laboratorio. Usar --testing antes de la acción para aislar volúmenes y credenciales. [Instrucciones](SIMULATION_SCENARIOS.md).


Para F2 operar desde PowerShell en la raíz, con `./scripts/manage.ps1` y las acciones del [manual](FASE_2.md). El contenedor construye con Node 24 y pnpm fijados; Windows conserva su runtime. Los cambios de código se incorporan al ejecutar `start` nuevamente.
Raíz única D:\Desarrollo\LumaesManager. Windows y WSL 2 para Docker Desktop; producción Linux. Rutas relativas, nombres de archivo con capitalización consistente, UTF-8, configuración por ambiente validada al inicio y scripts independientes de sintaxis exclusiva de Windows.

Inventario leído el 2026-11-28: Node del host 26.13.1, paquete npm 11.20.0, paquete pnpm 10.34.9. En PATH de Codex se resuelven Node 24.22.3 y pnpm 11.25.0; npm.cmd del host no estaba en ese PATH. Engine 29.9.2, Compose 5.6.1, distribución docker-desktop en WSL 2, VS Code 1.145.0 x64, Codex CLI 0.171.0-alpha.13.2. Bruno 4.4.0 y Antigravity declarados por el propietario. pgadmin visible como contenedor activo. No se requiere iniciar herramientas gráficas.

## Ciclo de trabajo para ambos agentes
Leer [instrucciones](../AGENTS.md) y las memorias, comprobar raíz y alcance, revisar archivos y ADR, reservar los archivos a editar, comparar cambios, validar requisitos y actualizar memoria, transferencia y changelog. Coordinar por turnos. Documentar cambio de arquitectura con alternativa, coste y dueño de aprobación.

TS estricto, nombres descriptivos, dependencias dirigidas y sin any injustificado. Reutilizar casos de uso; validar todos los límites. API futura /api/v1, OpenAPI, DTO estables, paginación con límite máximo, filtros y ordenamientos permitidos. Errores con código estable, mensaje y correlación; 400 entrada, 401 identidad, 403 permiso, 409 conflicto. Consultas por lotes e índices medidos evitan N+1. Métricas p95 y antigüedad de cola con tamaño de muestra, datos y carga declarados. Sin caché o concurrencia adicional sin medir el problema.

Gestión futura: un lockfile pnpm común, gestor y runtime fijados al aprobar matriz, revisar engines, peers, binarios nativos y avisos de seguridad, instalación congelada reproducible. Ninguna instalación o scaffolding en F1.

## Flujo local con Git
Revisar git status al iniciar y git diff al entregar. Resumir los archivos modificados y las validaciones para que el propietario revise el cambio. Solo el propietario sube los cambios a GitHub.

## Respaldo selectivo de trabajo local
Antes de una edición importante identificar los archivos concretos afectados. Propuesta: bajo backups/AAAA-MM-DD_HHMM_Fn/ guardar solo su versión previa con rutas relativas y manifiesto de tamaño, SHA-256 y motivo. Incluir configuración saneada y ejemplos sin secretos. Excluir la carpeta backups, dependencias, builds, cachés, temporales, credenciales, datos reales y volúmenes. No copiar recursivamente el proyecto. Para probar, reconstruir solo la selección en carpeta temporal de verificación dentro de la raíz, comparar hashes, leer contenido y registrar resultado. Antes de restaurar sobre un archivo actual, preservar su versión y mostrar diferencias. Sin borrado de respaldos ni copias externas sin permiso. Una copia en el mismo disco no protege de perder la unidad ni sustituye historial, ramas y revisión de Git.

Servicios ajenos protegidos: jboss81, cloudflared, guacamole, postgres_waiter, guacamole-db, guacd, pgadmin y postgres18. Prohibido detenerlos, compartir sus redes/volúmenes, limpiar Docker globalmente, mover almacenamiento, modificar túneles o tocar rem.lumaes.store. Sin VPS, otra distribución, DBeaver ni herramientas globales.
