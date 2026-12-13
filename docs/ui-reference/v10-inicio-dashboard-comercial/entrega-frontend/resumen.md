# Entrega Frontend `v10-inicio-dashboard-comercial` — Estado del sistema: Dashboard comercial

## 1. Cambios implementados

Se adaptó la pantalla Inicio ([`/`](../../../../apps/web/app/page.tsx), «Estado del sistema») manteniendo intacta la experiencia histórica `v03` y añadiendo en el perfil privado de testing autorizado las dos vistas internas solicitadas, sin crear nuevas pestañas en `AppShell.tsx` ni mezclar datos entre fuentes:

1. **Resumen de contrato (`/?fuente=contrato`, predeterminado en perfil privado autorizado):**
   - Encabezado con chip permanente `Testing · comercial deshabilitado`, banda fija de solo lectura (`Solo lectura`, **Contrato de prueba**, `Testing`, `Comercial deshabilitado`, `Automatización deshabilitada`, `Datos persistidos · no son ventas reales`) y botón **Actualizar consulta** (exclusivamente `GET`).
   - **Filtros temporales sobre `observed` (`America/Mexico_City`):** selector `Todo el período`, `Hoy`, `Últimos 7 días` y `Personalizado` (`Desde` / `Hasta (inclusivo)`), botón **Aplicar período**, validación previa al envío (fechas vacías, inválidas o rango invertido), cálculo dinámico del día calendario actual en México sin desplazamientos horarios fijos (`from` inclusivo a medianoche inicial, `to` exclusivo a medianoche del día posterior) y etiqueta visible **`Por observación, no por fecha de compra.`**
   - **Ventas registradas (`GET /api/admin/dashboard`):** cuatro KPIs (`Órdenes registradas`, `Pagadas`, `Pendientes de pago`, `Canceladas`) más bloque **Revisión e integridad** (`Órdenes en revisión`, `Órdenes incompletas`, `Unidades registradas` preservando cadenas de texto con `No disponible` cuando `units === null` y `'0'` textual en vacío sin convertir jamás a `Number`, y `Última sincronización del conjunto` en `America/Mexico_City` aclarando que corresponde al máximo `synced`).
   - **Accesos rápidos:** enlaces directos a **Pedidos de contrato** (`/pedidos?fuente=contrato`) y **Monitoreo de contrato** (`/integracion/mercadolibre?vista=monitoreo`).
   - **Estado operativo global (`GET /api/admin/integration` sin parámetros):** sección independiente con etiqueta **`Ámbito global · sin filtro temporal`**, reutilizando `fetchAdminIntegrationSnapshot`, `deriveObligationGroupSummary` (`PENDING + LEASED`, o `No disponible` si `summary === null`), `getSnapshotConnectionPresentation` (`connection === null` no asume cuenta desvinculada), estado de receptor/corte/comercial/automatización e **Incidencias de la instantánea** (`getSnapshotAlertPresentation` conservando `gap` y aviso explícito cuando `alerts` está vacío). Aplicar un filtro temporal vuelve a consultar exclusivamente el dashboard sin alterar ni reconsultar integración.
   - **Consultas independientes, cancelación y aislamiento:** controladores `AbortController` separados por consulta, contadores generacionales contra respuestas tardías, aislamiento de errores transitorios (`503` en ventas bajo `cut` conserva `200 stopped: true` en diagnóstico operativo y viceversa), limpieza inmediata de datos afectados y bloqueo completo en ambos paneles ante `401`, `403` o violación de invariantes de seguridad.

2. **Resumen de laboratorio (`/?fuente=laboratorio` y único modo fuera del perfil privado):**
   - Fuera del perfil privado (`!contractDashboardEnabled`), `/` renderiza directamente `DashboardClient` (`v03`) sin exponer pestañas ni código activo de contrato.
   - Dentro del perfil privado, `DashboardHubClient` permite cambiar mediante ratón o teclado (`ArrowRight`/`ArrowLeft`/`Home`/`End`) hacia `Resumen de laboratorio`, cargando bajo demanda `/api/lab/summary` y `/api/lab/orders?queue=urgent&limit=6` sin ejecutar ninguna llamada a `/api/admin/dashboard` ni `/api/admin/integration`.

## 2. Componentes implementados

| Componente / Módulo | Ubicación | Propósito |
| --- | --- | --- |
| `ContractDashboardClient` | `apps/web/components/ContractDashboardClient.tsx` | Vista comercial de contrato (`GET /api/admin/dashboard` + `GET /api/admin/integration`), filtros temporales, KPIs, integridad, accesos rápidos y supervisión global independiente |
| `DashboardHubClient` | `apps/web/components/DashboardHubClient.tsx` | Hub accesible (`tablist`/`tabpanel`) para alternar entre `Resumen de contrato` y `Resumen de laboratorio` en `/` |
| `DashboardClient` (`embedded`) | `apps/web/components/DashboardClient.tsx` | Adaptación con prop opcional `embedded` para reutilizar `v03` dentro del hub evitando encabezado duplicado |
| `contract-dashboard.ts` | `apps/web/lib/contract-dashboard.ts` | Conversión calendario `America/Mexico_City` → UTC (`[from, to)`), validación de rango, cliente `fetchAdminSalesDashboard` con `readDashboard`, formateo textual seguro de `units` y detección de barreras de seguridad |
| `contract-sales.ts` (`scope: 'dashboard'`) | `apps/web/lib/contract-sales.ts` | Extensión del clasificador de errores HTTP (`400`/`401`/`403`/`404`/`405`/`503`/`504`) para `/api/admin/dashboard` |

## 3. Archivos modificados y creados

### Producción y pruebas (`apps/web/` únicamente)
- Creado: `apps/web/lib/contract-dashboard.ts`
- Creado: `apps/web/lib/contract-dashboard.test.ts`
- Creado: `apps/web/components/ContractDashboardClient.tsx`
- Creado: `apps/web/components/DashboardHubClient.tsx`
- Modificado: `apps/web/lib/contract-sales.ts`
- Modificado: `apps/web/components/DashboardClient.tsx`
- Modificado: `apps/web/app/page.tsx`

### Documentación y evidencias UI/UX
- Actualizado: `docs/ui-reference/README.md`
- Creado: `docs/ui-reference/v10-inicio-dashboard-comercial/entrega-frontend/resumen.md`
- Creado: `docs/ui-reference/v10-inicio-dashboard-comercial/entrega-frontend/capturas/` (21 capturas reales)
- Creado: `docs/ui-reference/intercambio/v10-inicio-dashboard-comercial-entrega.zip`

*(No se modificaron `apps/api/`, el BFF `/api/admin/[...parts]`, `packages/contracts/`, `packages/database/`, migraciones Prisma, Redis, Workers, Dockerfiles, scripts de infraestructura, ni rutas ajenas a `/`.)*

## 4. Rutas y contratos utilizados

- **Ruta UI:** `/` (`?fuente=contrato` | `?fuente=laboratorio`), sin crear entradas nuevas en `AppShell.tsx`.
- **Enlaces rápidos en contrato:** `/pedidos?fuente=contrato` y `/integracion/mercadolibre?vista=monitoreo`.
- **Contratos BFF consumidos:**
  - `GET /api/admin/dashboard` (parámetros opcionales exclusivos `from` y `to` en UTC ISO con milisegundos).
  - `GET /api/admin/integration` (sin parámetros).
- **Decodificadores y tipos compartidos (`@lumaes/contracts`):** `readDashboard`, `SalesDashboard`, `readIntegration`, `IntegrationSnapshot`.
- **Invariantes comprobadas tras decodificar:** `source === 'contract'`, `environment === 'testing'`, `commercial === false`, `automationAllowed === false` y `summary.automationAllowed === false` cuando `summary !== null`.

## 5. Validaciones ejecutadas y resultados efectivos

### A. Compilación, tipos, lint y pruebas unitarias / integración (`lumareg102` y `lumaui102`)
- **`pnpm build` (Next.js `16.4.6` Turbopack + paquetes workspace en `lumaui102:test` y `lumareg102:test`):** Exit `0`.
- **`pnpm typecheck` (`7` proyectos workspace) y `pnpm lint`:** Exit `0`.
- **Pruebas unitarias (`apps/web/lib/contract-dashboard.test.ts` + `dashboard.test.ts` + `integration-monitor.test.ts` + `contract-sales.test.ts`):** `4` archivos / `29` pruebas aprobadas (`5` nuevas en `contract-dashboard.test.ts` verificando cambio de día UTC vs `America/Mexico_City`, conversión de límites inclusivo/exclusivo, rangos inválidos/vacíos sin claves repetidas, `units: null` y valores grandes sin coerción numérica, `commercial: true`/campo extra rechazados y errores HTTP `400`/`401`/`403`/`404`/`405`/`503`/`504` más `AbortError`).
- **Regresión completa en `lumareg102` (`frontend-testing.ps1 test -Regression`):** **`26` archivos de prueba / `421` pruebas aprobadas** (incluidas las `416` anteriores más las `5` nuevas de `v10`), conservando las **`10` migraciones Prisma** sin cambios.
- **Escenarios simulados (`frontend-testing.ps1 scenarios -Regression`):** **`79` / `79` escenarios `PASS`**.

### B. Verificación extremo a extremo real en `lumaui102` (sin interceptación de respuestas)

Ejecutada en Chromium aislado (`lumaui102-browser:test`) contra `http://web:3000` y BFF real sobre datos persistidos:

| Caso / Perfil | Observaciones y aserciones efectivas | Captura asociada |
| --- | --- | --- |
| **Perfil `normal` (`1920x1080` y completa)** | Vista predeterminada `Resumen de contrato`; `54` órdenes, `18` pagadas, `18` pendientes de pago, `18` canceladas, `36` en revisión, `1` incompleta, `144` unidades, `0` trabajo pendiente, alerta `gap`, `0` auto-polling en espera y `0` errores de consola | [`01-escritorio-normal-1920x1080.png`](./capturas/01-escritorio-normal-1920x1080.png) / [`01b-escritorio-normal-completo-1920x1080.png`](./capturas/01b-escritorio-normal-completo-1920x1080.png) |
| **Filtros temporales (`America/Mexico_City`)** | Cambio de selector en borrador no dispara peticiones hasta pulsar `Aplicar período`; `Hoy` y `Últimos 7 días` consultan únicamente `dashboard` sin reconsultar `integration`; rango invertido bloqueado localmente sin red; rango vacío (`2020-01-01` → `from=2020-01-01T06:00:00.000Z&to=2020-01-02T06:00:00.000Z`) muestra `0` órdenes, `0` unidades y `Sin sincronización registrada para este conjunto` manteniendo intactos `Estado operativo` y alerta `gap` | [`06a-filtro-hoy-1920x1080.png`](./capturas/06a-filtro-hoy-1920x1080.png), [`06b-filtro-semana-1920x1080.png`](./capturas/06b-filtro-semana-1920x1080.png), [`06c-filtro-vacio-1920x1080.png`](./capturas/06c-filtro-vacio-1920x1080.png) |
| **Perfil `empty`** | `0` órdenes, `0` unidades textuales, `lastSync: null`, `Sin alertas registradas en la instantánea.`, `Conexión ficticia vinculada` | [`07b-perfil-vacio-1920x1080.png`](./capturas/07b-perfil-vacio-1920x1080.png) |
| **Perfil `exceptions`** | `54` órdenes, `1` trabajo pendiente, alertas `gap`, `sync_error` y `failed` | [`07c-incidencias-exceptions-1920x1080.png`](./capturas/07c-incidencias-exceptions-1920x1080.png) / [`07c-incidencias-exceptions-completo-1920x1080.png`](./capturas/07c-incidencias-exceptions-completo-1920x1080.png) |
| **Corte real (`cut`) y errores `503` / `401` / recuperación** | Bajo `cut`, `dashboard` devolvió `503` (`Resumen de ventas no disponible`, KPIs limpiados) mientras `integration` devolvió `200` reducido (`Trabajo pendiente: No disponible`, `Corte activo`, alerta `stop`); al reanudar `resume`, `Actualizar consulta` recuperó `200`; al detener `lumaui102-api-1`, ambos mostraron `503` independiente y recuperaron `200` al reiniciar API; tras `POST /api/auth/logout`, `401` limpió ambos bloques y mostró `Volver al login` | [`07a-diagnostico-reducido-y-503-real-1920x1080.png`](./capturas/07a-diagnostico-reducido-y-503-real-1920x1080.png), [`07e-error-503-completo-real-1920x1080.png`](./capturas/07e-error-503-completo-real-1920x1080.png), [`07f-recuperacion-200-1920x1080.png`](./capturas/07f-recuperacion-200-1920x1080.png), [`07d-error-401-real-1920x1080.png`](./capturas/07d-error-401-real-1920x1080.png) |
| **Responsivo y tema oscuro** | Sin desbordamiento horizontal en `1920x1080`, `1366x768`, `820x1024`, `390x844` (controles `>= 44 px`) ni `320x640`; contraste verificado en tema oscuro escritorio y móvil | [`02-portatil-1366x768.png`](./capturas/02-portatil-1366x768.png), [`03-tableta-820x1024.png`](./capturas/03-tableta-820x1024.png), [`04-movil-390x844.png`](./capturas/04-movil-390x844.png), [`04b-movil-completo-390x844.png`](./capturas/04b-movil-completo-390x844.png), [`05-oscuro-escritorio-1920x1080.png`](./capturas/05-oscuro-escritorio-1920x1080.png), [`05b-oscuro-movil-390x844.png`](./capturas/05b-oscuro-movil-390x844.png) |
| **Histórico `v03`, accesos rápidos y aislamiento** | Navegación por teclado `ArrowRight` / `Home` entre `Resumen de contrato` y `Resumen de laboratorio` (`v03` intacto con `7` pendientes / `2` urgentes y `0` llamadas de contrato en Laboratorio); enlaces hacia `v07` y `v09` operativos; `v06`, `v08`, `/productos` y `/laboratorio` funcionales; con `Host: localhost:3000`, SSR de `/` no renderiza `Resumen de contrato` y `/api/admin/dashboard` responde `403`; `check -Data normal` cerró con `Chromium BFF SQL OK normal 54` | [`08a-v03-laboratorio-1920x1080.png`](./capturas/08a-v03-laboratorio-1920x1080.png), [`09a-no-regresion-v07-pedidos-1920x1080.png`](./capturas/09a-no-regresion-v07-pedidos-1920x1080.png), [`09b-no-regresion-v09-monitoreo-1920x1080.png`](./capturas/09b-no-regresion-v09-monitoreo-1920x1080.png) |

## 6. Diferencias respecto a la referencia visual (`referencia.html` / `referencia.png`)

1. Se excluyeron por completo los controles de demostración de escenarios del prototipo HTML y su fecha ilustrativa fija (`2026-12-13`), calculando `Hoy` y `Últimos 7 días` dinámicamente en `America/Mexico_City`.
2. Se integraron ambas vistas reales dentro de `/` (`Resumen de contrato` y `Resumen de laboratorio` reutilizando `v03` `DashboardClient` completo en lugar de una tarjeta estática).
3. En `Estado operativo` se añadieron las filas explícitas de `Integración comercial` y `Automatización` solicitadas en `spec.md` §11 junto con `Conexión de contrato`, `Trabajo pendiente (PENDING + LEASED)`, `Interruptor local` y `Receptor`.

## 7. Problemas detectados y limitaciones

- **PowerShell 5.1 / Edge (`scripts/frontend-testing.ps1`):** Como se documentó en `v07`–`v09`, el entorno local ejecuta Windows PowerShell 5.1 (`powershell`), por lo que el navegador utilizado para E2E fue el contenedor Chromium aislado `lumaui102-browser:test` sin modificar `scripts/frontend-testing.ps1`.
- **Tipografía en contenedor Chromium Linux (`Liberation Mono`):** Documentada en `v08` y `v09`; no se modificó la tipografía global.
- **Pruebas unitarias vs E2E:** Estados de respuesta no reproducibles directamente contra la infraestructura intacta (`units: null`, violación de invariantes como `commercial: true`, `400`/`404`/`405`/`504` y cruce de medianoche UTC vs `America/Mexico_City`) quedaron verificados mediante pruebas unitarias en `apps/web/lib/contract-dashboard.test.ts`.
- **Barra inferior fija móvil en `fullPage`:** En [`04b-movil-completo-390x844.png`](./capturas/04b-movil-completo-390x844.png), Playwright posiciona el menú inferior fijo dentro del primer viewport al capturar página completa; en [`04-movil-390x844.png`](./capturas/04-movil-390x844.png) se muestra correctamente anclado abajo.

## 8. Pendientes de backend y cierre del bloque

- **Sin bloqueos pendientes para `v10`.** Todas las capacidades requeridas existen en `GET /api/admin/dashboard` y `GET /api/admin/integration`.
- Actividad detenida al cierre de `v10` conforme a instrucciones, sin iniciar `v11`, `F10.2B` ni consolidación en Git sin autorización.

## 9. Estado final de los entornos Docker y paquete de entrega

- Perfil restaurado en `lumaui102`: **`normal`** (`Testing snapshot ready normal`, validado con `check -Data normal`).
- Entornos **`lumaui102`** y **`lumareg102`**: detenidos limpiamente sin contenedores en ejecución ni limpiezas globales de Docker.
- Ruta absoluta del paquete ZIP generado:
  `D:\Desarrollo\LumaesManager\docs\ui-reference\intercambio\v10-inicio-dashboard-comercial-entrega.zip`
