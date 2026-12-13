# Entrega Frontend `v09-monitoreo-operativo` — Integración Mercado Libre: Monitoreo operativo

## 1. Cambios implementados

Se amplió la pantalla existente [`/integracion/mercadolibre`](../../../../apps/web/app/integracion/mercadolibre/page.tsx) manteniendo la experiencia histórica `v06` y añadiendo la vista de solo lectura **Monitoreo de contrato** (`v09`) dentro de dos vistas internas sin agregar una nueva pestaña al menú lateral de `AppShell.tsx`.

### Vistas internas e interacciones

1. **Conexión de laboratorio (`?vista=conexion`, vista predeterminada cuando `F05` está habilitado):**
   - Conserva íntegramente el módulo `v06` (`MercadoLibreIntegrationClient.tsx`), su consulta de custodia `GET /auth/mercadolibre/connection`, flujo PKCE `POST /auth/mercadolibre/start`, retorno `callback`, estado `CONNECTED`/`UNCERTAIN`/`REAUTHORIZE`/`DISCONNECTED`/`REVOKED`, desvinculación con confirmación explícita y advertencias permanentes de proveedor ficticio.
   - Al permanecer en esta pestaña no se ejecuta ninguna solicitud automática hacia `/api/admin/integration`.
2. **Monitoreo de contrato (`?vista=monitoreo`):**
   - Accesible mediante el `tablist` accesible (`ArrowRight`/`ArrowLeft`/`Home`/`End`, controles táctiles `>= 44 px` en móvil y actualización no destructiva de la URL vía `window.history.replaceState`).
   - Encabezado diferenciado con chip permanente `Testing · comercial deshabilitado`, indicador `Solo lectura`, `Contrato de prueba`, `Testing`, `Comercial deshabilitado`, `Automatización deshabilitada`, aclaración explícita `Instantánea persistida · no es monitoreo en vivo` y botón **Actualizar consulta** (exclusivamente `GET`).
   - **Incidencias de la instantánea** en la parte superior, mostrando de forma visible códigos documentados (`stop`, `authorization`, `expiry`, `unavailable`, `gap` — conservado aunque exista página completa, `sync_error`, `failed`, `backlog`) o aviso explícito cuando `alerts` está vacío (`Sin alertas registradas en la instantánea`) sin afirmar disponibilidad en vivo.
   - **Indicadores principales persistidos** calculados exclusivamente desde `summary`:
     - *Órdenes registradas* (`summary.orders`)
     - *Trabajo pendiente* (`PENDING + LEASED` sumado desde `summary.groups`)
     - *Órdenes en revisión* (`summary.review`, aclarando que es distinto de obligaciones `REVIEW`)
     - *Órdenes incompletas* (`summary.incomplete`) junto con *Revisión logística* (`summary.logisticsReview`)
     - Cuando `summary === null` (diagnóstico reducido por corte local), todos los KPIs y secciones derivadas muestran **`No disponible`** y nunca asumen `0`.
   - **Distribución en dos columnas en escritorio y una columna en tableta/móvil:**
     - Columna principal: **Conexión y credenciales** (`America/Mexico_City`, diferenciando `connection === null` de cuenta desvinculada), **Notificaciones y obligaciones** (agrupación y suma de múltiples filas por estado `PENDING`, `LEASED`, `DONE`, `FAILED`, `STALE`, `REVIEW`, reentregas duplicadas, antigüedad pendiente más antigua y códigos de error), y **Sincronización y conciliación** (`summary.cursors` por `mode`/`topic`/`updated`/`complete`/`gap`/`error` preservando `gap` y errores históricos).
     - Columna secundaria: **Servicios operativos** (`Renew`, `Consume`, `Dispatch`, `Sync`, `Reconcile`, `Missed` presentando `Desconocido` y `Detenido por corte` en tono neutro/ámbar sin indicadores verdes falsos) y **Seguridad y capacidades** (`receptor`, interruptor de corte, integración comercial, automatización y capacidades locales `Consulta de órdenes` / `Consulta de envíos` sin controles de mutación).
   - **Manejo estricto de errores, cancelación y aislamiento:**
     - Cancelación mediante `AbortController` ante desmontaje o nueva consulta.
     - Limpieza inmediata de métricas previas cuando falla una consulta o expira la sesión (`clearStaleData = true` para `401`, `403`, `404`, `405`, `503`, `504`, red y errores de contrato) y reintento exclusivo mediante `GET` (`Reintentar consulta`) o acceso a `/login` en `401`.
     - Restricción SSR y BFF al perfil privado de testing (`web:3000`, `APP_ENV=testing`, `FRONTEND_TEST=private`, `ML_MODE=disabled`, simulación activa).

## 2. Componentes implementados

| Componente / Módulo | Ubicación | Propósito |
| --- | --- | --- |
| `IntegrationMonitorClient` | `apps/web/components/IntegrationMonitorClient.tsx` | Vista completa de solo lectura de Monitoreo de contrato (`GET /api/admin/integration`), indicadores, incidencias, columnas operativas y estados de error/disponibilidad |
| `MercadoLibreIntegrationHub` | `apps/web/components/MercadoLibreIntegrationHub.tsx` | Hub con `tablist` accesible por teclado para alternar entre Conexión de laboratorio (`v06`) y Monitoreo de contrato (`v09`) más acción `Actualizar consulta` |
| `MercadoLibreIntegrationClient` (`embedded`) | `apps/web/components/MercadoLibreIntegrationClient.tsx` | Adaptación mínima con prop opcional `embedded` para evitar encabezado duplicado manteniendo intacta la lógica `v06` |
| `integration-monitor.ts` | `apps/web/lib/integration-monitor.ts` | Cliente HTTP relativo sin parámetros, validación de invariantes de contrato (`source`, `environment`, `commercial`, `automationAllowed`), agregación de grupos, presentadores y `parseSafeIntegrationTab` |
| `contract-sales.ts` (`executeAdminSalesGet` / `scope: 'integration'`) | `apps/web/lib/contract-sales.ts` | Extensión compartida de manejo HTTP (`400`/`401`/`403`/`404`/`405`/`503`/`504`) con limpieza de estado obsoleto para monitoreo |

## 3. Archivos modificados y creados

### Producción y pruebas (`apps/web/` únicamente)
- Creado: `apps/web/lib/integration-monitor.ts`
- Creado: `apps/web/lib/integration-monitor.test.ts`
- Creado: `apps/web/components/IntegrationMonitorClient.tsx`
- Creado: `apps/web/components/MercadoLibreIntegrationHub.tsx`
- Modificado: `apps/web/lib/contract-sales.ts`
- Modificado: `apps/web/components/MercadoLibreIntegrationClient.tsx`
- Modificado: `apps/web/app/integracion/mercadolibre/page.tsx`

### Documentación y evidencias UI/UX
- Actualizado: `docs/ui-reference/README.md`
- Creado: `docs/ui-reference/v09-monitoreo-operativo/entrega-frontend/resumen.md`
- Creado: `docs/ui-reference/v09-monitoreo-operativo/entrega-frontend/capturas/` (17 capturas reales)
- Creado: `docs/ui-reference/intercambio/v09-monitoreo-operativo-entrega.zip`

*(No se modificaron `apps/api/`, el BFF `/api/admin/[...parts]`, `packages/contracts/`, `packages/database/`, migraciones Prisma, Redis, Workers, Dockerfiles, scripts de infraestructura, ni rutas ajenas a `v09`.)*

## 4. Rutas y contratos utilizados

- **Ruta UI conservada:** `/integracion/mercadolibre` (`?vista=conexion` | `?vista=monitoreo`), sin añadir pestañas nuevas en `AppShell.tsx`.
- **Rutas `v06` preservadas:** `/auth/mercadolibre/connection`, `/auth/mercadolibre/start`, `/auth/mercadolibre/callback`.
- **Contrato BFF consumido en `v09`:** `GET /api/admin/integration` (mismo origen, `credentials: 'same-origin'`, `cache: 'no-store'`, sin query string ni parámetros adicionales).
- **Decodificador y tipo compartido reutilizado:** `readIntegration` y `IntegrationSnapshot` desde `@lumaes/contracts` (`packages/contracts/src/admin-sales.ts`).
- **Invariantes comprobadas tras decodificar:** `source === 'contract'`, `environment === 'testing'`, `commercial === false`, `automationAllowed === false` y `summary.automationAllowed === false` cuando `summary !== null`.

## 5. Validaciones ejecutadas y resultados efectivos

### A. Compilación, tipos, lint y pruebas unitarias / integración (`lumareg102` y `lumaui102`)
- **`pnpm build` (Next.js 16.4.6 Turbopack + paquetes workspace en `lumaui102:test` y `lumareg102:test`):** Exit `0`, compilación exitosa incluyendo `/integracion/mercadolibre`, sin advertencias ni errores.
- **`pnpm typecheck` (7 proyectos workspace):** Exit `0`.
- **`pnpm lint` (`eslint apps packages tests`):** Exit `0`.
- **Pruebas unitarias específicas (`apps/web/lib/integration-monitor.test.ts` + `contract-sales.test.ts`):** `2` archivos, `21` pruebas aprobadas (`6` nuevas pruebas unitarias en `integration-monitor.test.ts` para contrato válido/reducido, rechazo de campos alterados, agregación multi-grupo vs `summary: null`, presentadores de estados/duraciones/errores `401`/`403`/`404`/`405`/`503`/`504` con limpieza de estado y selección de pestaña).
- **Regresión completa en `lumareg102` (`frontend-testing.ps1 test -Regression`):** **`25` archivos de prueba / `416` pruebas aprobadas** (incluidas las `410` pruebas previas, las `6` pruebas nuevas de `v09` y la prueba existente `F04 protege métricas y mantiene UI v06` en `apps/api/test/inbox.test.ts`), con `10` migraciones Prisma conservadas sin cambios.
- **Escenarios comerciales simulados en `lumareg102` (`frontend-testing.ps1 scenarios -Regression`):** **`79` / `79` escenarios `PASS`**.

### B. Verificación extremo a extremo real en `lumaui102` (sin interceptación de respuestas)

Ejecutada en Chromium aislado (`lumaui102-browser:test`) contra `http://web:3000` y BFF real sobre datos persistidos de testing:

| Perfil / Escenario | Comprobaciones y resultados efectivos observados | Captura asociada |
| --- | --- | --- |
| **Perfil `normal` (`1920x1080` y completa)** | Vista inicial `v06` intacta con `0` llamadas prematuras a `/api/admin/integration`; cambio por teclado `ArrowRight` a `Monitoreo de contrato`; recarga directa `?vista=monitoreo`; botón `Actualizar consulta` (`GET`); `0` auto-polling en espera; `54` órdenes, `0` trabajo pendiente, `36` revisión, `1` incompleta, `55` finalizadas, `6` servicios `Desconocido`, alerta `gap`, cursores `initial` y `missed`, capacidades `Consulta de órdenes` y `Consulta de envíos`, fechas en `America/Mexico_City`; `0 px` de desbordamiento y `0` errores de consola | [`01-escritorio-normal-1920x1080.png`](./capturas/01-escritorio-normal-1920x1080.png) / [`01b-escritorio-normal-completo-1920x1080.png`](./capturas/01b-escritorio-normal-completo-1920x1080.png) |
| **Portátil `1366x768`** | Distribución compacta de dos columnas sin desbordamiento horizontal | [`02-portatil-1366x768.png`](./capturas/02-portatil-1366x768.png) |
| **Tableta `820x1024`** | Adaptación en rejilla 2x2 de KPIs y columnas apiladas sin superposiciones | [`03-tableta-820x1024.png`](./capturas/03-tableta-820x1024.png) |
| **Móvil `390x844` y `320x640`** | Controles táctiles `>= 44 px`, `0 px` de desbordamiento horizontal en ambos anchos, lectura completa en columna única | [`04-movil-390x844.png`](./capturas/04-movil-390x844.png) / [`04b-movil-completo-390x844.png`](./capturas/04b-movil-completo-390x844.png) |
| **Tema oscuro (`1920x1080` y `390x844`)** | Variables `--bg-*`, `--text-*`, `--border-*` y chips de alerta con contraste legible | [`05-oscuro-escritorio-1920x1080.png`](./capturas/05-oscuro-escritorio-1920x1080.png) / [`05b-oscuro-movil-390x844.png`](./capturas/05b-oscuro-movil-390x844.png) |
| **Diagnóstico reducido real (`cut` / `STOP`)** | `/api/admin/integration` respondió `200` con `stopped: true`, `summary: null`, `capabilities: []`; UI mostró alerta `Corte local activo` (`stop`), `No disponible` sin asumir ceros y `Detenido por corte` en los 6 servicios | [`07a-diagnostico-reducido-real-1920x1080.png`](./capturas/07a-diagnostico-reducido-real-1920x1080.png) |
| **Perfil `empty`** | `summary` válido con `orders: 0`, `Sin alertas registradas en la instantánea`, `Conexión ficticia vinculada` y ceros solo cuando existe resumen válido | [`07b-perfil-vacio-1920x1080.png`](./capturas/07b-perfil-vacio-1920x1080.png) |
| **Perfil `exceptions`** | Alertas `gap`, `sync_error` y `failed` visibles arriba, `Trabajo pendiente: 1`, `Órdenes incompletas: 1` y estado de error histórico en cursor | [`07c-incidencias-exceptions-1920x1080.png`](./capturas/07c-incidencias-exceptions-1920x1080.png) |
| **Error `503` real y recuperación** | Al detener temporalmente `lumaui102-api-1` y pulsar `Actualizar consulta`, `/api/admin/integration` respondió `503`, limpió los KPIs previos y mostró `Diagnóstico no disponible`; al reanudar `api` y pulsar `Reintentar consulta` recuperó `200` vía `GET` | [`07e-error-503-real-1920x1080.png`](./capturas/07e-error-503-real-1920x1080.png) |
| **Error `401` real tras logout** | Tras `POST /api/auth/logout`, pulsar `Actualizar consulta` devolvió `401`, limpió métricas previas y mostró `Sesión administrativa expirada` | [`07d-error-401-real-1920x1080.png`](./capturas/07d-error-401-real-1920x1080.png) |
| **Aislamiento de host y `frontend-check`** | Con cabecera `Host: localhost:3000`, `/api/admin/integration` respondió `403` y SSR `/integracion/mercadolibre` emitió fallback `404` de Next.js sin filtrar vistas ni datos; `frontend-testing.ps1 check -Data normal` finalizó con `Chromium BFF SQL OK normal 54` | Evidencia verificada en consola E2E |
| **No regresión `v06`, `v03`, `v07` y `v08`** | Rutas `/integracion/mercadolibre` (`v06`), `/`, `/productos`, `/laboratorio`, `/pedidos` (`1–10 de 54`) y `/pedidos/contrato/9007199254740993123` operativas sin regresiones | [`08-no-regresion-v06-conexion-1920x1080.png`](./capturas/08-no-regresion-v06-conexion-1920x1080.png), [`09-no-regresion-inicio-1920x1080.png`](./capturas/09-no-regresion-inicio-1920x1080.png), [`09b-no-regresion-v07-pedidos-1920x1080.png`](./capturas/09b-no-regresion-v07-pedidos-1920x1080.png), [`10-no-regresion-v08-detalle-1920x1080.png`](./capturas/10-no-regresion-v08-detalle-1920x1080.png) |

## 6. Diferencias respecto a la referencia visual (`referencia.html` / `referencia.png`)

1. Se eliminaron deliberadamente los controles demostrativos de escenarios de la maqueta HTML y sus datos estáticos; la UI consume exclusivamente `GET /api/admin/integration` real.
2. En la columna lateral y barra de seguridad se muestran exclusivamente datos y capacidades presentes en `@lumaes/contracts` (`source`, `environment`, `commercial`, `automationAllowed`, `receptor`, `stopped`, `capabilities`), agregando la nota de instantánea persistida y evitando barras de progreso o porcentajes inexistentes.
3. Por requerimiento explícito de `spec.md`, **Incidencias de la instantánea** se colocó por encima de los indicadores principales para garantizar visibilidad inmediata de `gap`, `stop`, `failed` y `sync_error`.
4. En `Conexión y credenciales`, la referencia contemplaba estados adicionales que el servidor testing en `normal` devuelve con `status: 'CONNECTED'`, `lastRefresh: null` (`No disponible`), por lo que la presentación de estados alternativos (`REFRESHING`, `UNCERTAIN`, `REAUTHORIZE`, `DISCONNECTED`, `REVOKED`), errores `404`/`405`/`504`/contrato y duraciones antiguas se validó mediante pruebas unitarias en `apps/web/lib/integration-monitor.test.ts` (claramente separadas de la validación E2E).

## 7. Problemas detectados y limitaciones

- **Tipografía en contenedor Chromium Linux (`Liberation Mono`):** Ya diagnosticada en `v08`; el navegador aislado `lumaui102-browser:test` resuelve `sans-serif` del sistema hacia `LiberationMono`, mientras `apps/web/app/styles.css` define la pila sans-serif habitual. No se alteró la tipografía global ni la imagen base.
- **PowerShell 5.1 vs PowerShell 7 (`scripts/frontend-testing.ps1 edge`/`browser`):** El equipo host cuenta con Windows PowerShell 5.1 (`powershell`), no `pwsh`. Al ejecutar la acción `edge` desde PowerShell 5.1, la línea `119` de `scripts/frontend-testing.ps1` pierde las comillas dobles internas en `docker network inspect lumaui102_edge --format '{{index .Labels "lumaes.frontend"}}'` y falla en consola; por restricción estricta de alcance no se modificó `scripts/frontend-testing.ps1` y se utilizó el contenedor Chromium aislado `lumaui102-browser:test` igual que en `v07` y `v08`.
- **Streaming SSR con `loading.tsx` en `/integracion/mercadolibre`:** La ruta conserva `apps/web/app/integracion/mercadolibre/loading.tsx` de `v06`, por lo que al disparar `notFound()` tras `loading.tsx` ante un host no autorizado (`localhost:3000`) el flujo HTTP inicial envía código `200` seguido del marcador de fallback `404` de Next.js en el stream HTML (`NEXT_HTTP_ERROR_FALLBACK;404`) sin renderizar ni exponer la interfaz de conexión ni de monitoreo; paralelamente `/api/admin/integration` responde estrictamente HTTP `403`.
- **Captura de barra fija móvil en `fullPage`:** En [`04b-movil-completo-390x844.png`](./capturas/04b-movil-completo-390x844.png), Playwright reposiciona la barra inferior `position: fixed` sobre la altura del primer viewport al unir la página completa; en la vista real [`04-movil-390x844.png`](./capturas/04-movil-390x844.png) la barra permanece correctamente anclada al borde inferior.

## 8. Pendientes de backend / futuras iteraciones

- **Sin bloqueos bloqueantes para `v09`.** Todas las capacidades requeridas por `spec.md` ya existen en `GET /api/admin/integration`.
- Como mejoras futuras (fuera del alcance `v09`, solo si se habilitan contratos posteriores): exposición de historial cronológico de ejecuciones de workers/cursores y acciones operativas explícitas separadas del modo de solo lectura.

## 9. Estado final de los entornos Docker y paquete de entrega

- Perfil restaurado en `lumaui102`: **`normal`** (`Testing snapshot ready normal`, validado con `check -Data normal`).
- Entornos **`lumaui102`** y **`lumareg102`**: detenidos limpiamente (`Stopped`), conservando volúmenes e imágenes locales sin ejecutar limpiezas globales de Docker.
- Ruta absoluta del paquete ZIP generado:
  `D:\Desarrollo\LumaesManager\docs\ui-reference\intercambio\v09-monitoreo-operativo-entrega.zip`
