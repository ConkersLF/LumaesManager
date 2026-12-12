# Entrega Frontend — `v03-inicio-dashboard` (Rediseño de Estado del sistema en `/`)

**Especificación:** [spec.md](../entrada/spec.md)  
**Referencias visuales:** [referencia.png](../entrada/referencia.png) · [referencia.html](../entrada/referencia.html)  
**Alcance implementado:** exclusivamente `apps/web/` en la ruta `/` (página raíz, skeleton de carga, utilidades de dashboard y soporte de variante en `AppShell`), conservando intactas las rutas `/pedidos`, `/pedidos/[id]` y `/laboratorio`, así como backend, base de datos, contratos y Docker.

---

## 1. Cambios implementados

### A. Arquitectura y fuente de datos real en `/` (`apps/web/app/page.tsx` y `apps/web/lib/dashboard.ts`)
- Se reemplazó el panel técnico anterior de `/` por un dashboard operativo de primera entrada conectado exclusivamente a las fuentes reales ya existentes:
  - `fetchApiReadiness()` (`/health/ready`) para determinar disponibilidad real del backend (`Conectado` / `No disponible`), ambiente y versión.
  - `currentAppEnv()`, `isLabAuthorizedEnv()` y `process.env.ML_MODE` en servidor para distinguir con precisión ambiente de simulación vs integración externa.
  - `loadLabSummary()` y `loadLabOrders({ queue: 'urgent', limit: 6 })` ejecutados en paralelo en SSR (`force-dynamic`) cuando el ambiente tiene acceso al laboratorio.
- Se encapsuló la lógica pura y testeable en `apps/web/lib/dashboard.ts`:
  - `buildOperationStatus(...)`: distingue explícitamente conectividad del backend (`Conectado` / `No disponible`), texto de disponibilidad (`Sistema disponible` / `Disponibilidad limitada`), estado de Mercado Libre (`No conectado · simulación` cuando `ML_MODE === 'disabled'` con laboratorio habilitado, `Integración deshabilitada` cuando `ML_MODE === 'disabled'` fuera del laboratorio, o `No verificado`) y aviso discreto no intrusivo en simulación (`Sin envíos de mensajes ni cambios en producción.`).
  - `selectPriorityUrgentOrders(orders, 5)`: deduplica por `id`, prioriza `overdue` antes de `near_deadline` y limita el bloque a un máximo de 5 pedidos.
  - `formatUrgentBreakdown(counts)` y `buildPriorityFooterText(...)`: generan los subtítulos dinámicos de urgentes y el pie de la tabla sin cifras fijas heredadas de la referencia HTML.

### B. Jerarquía operativa y navegación (`apps/web/components/DashboardClient.tsx`, `apps/web/components/AppShell.tsx` y `apps/web/app/loading.tsx`)
- Se habilitó `variant="dashboard"` en `AppShell.tsx` para reutilizar el shell visual `.orders-scope` (barra lateral de escritorio, encabezado móvil, navegación inferior móvil y selector de tema `sistema / claro / oscuro`) sin alterar `orders` ni `default`.
- **Encabezado:** título `Estado del sistema`, subtítulo `Resumen operativo de atención y pedidos pendientes.` e indicador discreto `Simulación · <appEnv>` únicamente en modo simulación.
- **Estado de operación (`AC02`):** franja compacta con indicadores separados para `Backend` y `Mercado Libre` más aviso operativo discreto en simulación.
- **Cuatro indicadores KPI clicables (`AC03`):**
  1. `Pendientes` -> `/pedidos`
  2. `Sin respuesta` -> `/pedidos?queue=awaiting_reply`
  3. `Por revisar` -> `/pedidos?queue=needs_review`
  4. `Urgentes` -> `/pedidos?queue=urgent` (calculado con `computeUrgentOrdersCount` evitando duplicidades; en fallos de backend muestra `—` y nunca `0`).
  En móvil (`< 768px`) la rejilla 2×2 oculta la línea descriptiva secundaria para mantener tarjetas compactas (`64px`) y dejar visible el inicio de **Atención prioritaria** sobre la barra inferior.
- **Atención prioritaria (`AC04`, `AC05`):** muestra hasta 5 pedidos urgentes únicos (producto, `+N producto(s)` cuando hay múltiples partidas, ID, SKU, piezas, estado de despacho y estado de grabado) con borde de prioridad lateral y enlace **Ver →** directo a `/pedidos?queue=urgent&selected=<id>` para abrir el panel lateral del pedido correcto en la cola de urgentes.
- **Accesos rápidos (`AC06`):** únicamente dos enlaces reales (`Pedidos pendientes` -> `/pedidos` y `Laboratorio` -> `/laboratorio`, este último visible solo cuando `labEnabled` es verdadero).
- **Diagnóstico del sistema colapsable (`AC08`):** implementado con `<details id="panel-diagnostico-sistema">` cerrado por defecto (compatible con foco/teclado nativos y con `Sistema disponible` presente en el HTML SSR para integridad de pruebas existentes). Al desplegarlo muestra disponibilidad, API Backend, ambiente, versión, origen de datos, zona horaria (`America/Mexico_City`), reloj de referencia, umbral próximo a vencer, última actualización y acción `Actualizar ahora` contra los endpoints BFF existentes (`GET /api/lab/summary` y `GET /api/lab/orders?queue=urgent&limit=6`).
- **Estados diferenciados (`AC09`, `AC10`):** skeleton estable (`app/loading.tsx` con `aria-busy="true"` y sin ceros falsos), bandeja totalmente vacía, sin urgentes con pedidos activos, fallo parcial (preservando KPIs reales si `summary` respondió y ofreciendo `Reintentar` en `Atención prioritaria`), y backend no disponible (`—` en KPIs y botón `Reintentar`).

---

## 2. Archivos creados y modificados

Todos los cambios productivos quedaron estrictamente dentro de `apps/web/`:
- **Creados:**
  - `apps/web/lib/dashboard.ts`
  - `apps/web/lib/dashboard.test.ts` (3 pruebas unitarias nuevas)
  - `apps/web/components/DashboardClient.tsx`
  - `apps/web/app/loading.tsx`
- **Modificados:**
  - `apps/web/components/AppShell.tsx`
  - `apps/web/app/page.tsx`

*(No se crearon rutas nuevas en `apps/web/app/api/` ni se modificaron backend, PostgreSQL, Prisma, Redis, Workers, Docker ni WireMock.)*

---

## 3. Validaciones ejecutadas y resultados

### Compilación, TypeScript, Linter y Pruebas (Docker `lumaes-manager-app:0.1.0`)
- **`docker compose --env-file .env -p lumaes-manager -f compose.yaml -f infrastructure/docker/compose.simulator.yaml build api`** (incluye `prisma generate` y `pnpm build`):
  - Exitoso (`Scope: 7 of 8 workspace projects`: `packages/config`, `packages/contracts`, `packages/database`, `packages/shared`, `apps/api`, `apps/worker` y `apps/web` `next build` en `Done`; la raíz `lumaes-manager` no tiene script `build` propio al usar `pnpm -r --if-present`). Las rutas construidas mantienen `/` como única ruta modificada sin endpoints nuevos.
- **`pnpm typecheck`** (dentro del contenedor `api`):
  - Exitoso (`7 of 8 workspace projects` en `Done`, código `0`).
- **`pnpm lint`**:
  - `eslint apps packages tests` finalizado con **0 errores** (código `0`).
- **`pnpm test`** (`vitest run`):
  - **8 archivos de prueba aprobados / 43 pruebas aprobadas** (código `0`):
    - `apps/web/lib/dashboard.test.ts` (**3 nuevas pruebas**, aprobadas)
    - `apps/web/lib/order-filters.test.ts` (4)
    - `apps/web/lib/rule-validation.test.ts` (4)
    - `apps/web/lib/format.test.ts` (8)
    - `apps/web/lib/demo-data.test.ts` (6)
    - `apps/web/lib/lab-client.test.ts` (8)
    - `packages/database/test/foundation.test.ts` (5)
    - `tests/integration/diagnostics.test.ts` (5; verifica `Sistema disponible` en `/` SSR HTML)

### Verificación en navegador Chrome real (CDP, `deviceScaleFactor: 1`) y criterios `AC01`–`AC12`
- **`AC01` (jerarquía y simplificación):** PASS. Título, subtítulo, estado de operación, 4 KPIs, Atención prioritaria, 2 accesos rápidos y diagnóstico colapsado por defecto sin ruido técnico en la vista principal.
- **`AC02` (simulación, backend y Mercado Libre):** PASS. `Backend: Conectado` separado de `Mercado Libre: No conectado · simulación`, badge `Simulación · development` y nota `Sin envíos de mensajes ni cambios en producción.`.
- **`AC03` (KPIs reales y navegación a `/pedidos`):** PASS. Conteos dinámicos reales observados del entorno (`38`, `2`, `30`, `3`) y enlace validado hacia `/pedidos`, `/pedidos?queue=awaiting_reply`, `/pedidos?queue=needs_review` y `/pedidos?queue=urgent`.
- **`AC04` (Atención prioritaria ≤ 5 únicos):** PASS. 3 urgentes únicos devueltos (`overdue` primero: `demo-order-ship-overdue` y luego `near_deadline`: `demo-order-ship-near`, `ship-near-...`), producto, ID, SKU, piezas, estado de vencimiento y grabación y acción `Ver →`.
- **`AC05` (Ver -> detalle correcto en `/pedidos`):** PASS. Clic en `Ver →` de `demo-order-ship-overdue` abrió `/pedidos?queue=urgent&selected=demo-order-ship-overdue` con su diálogo lateral abierto mostrando exactamente `demo-order-ship-overdue`.
- **`AC06` (Accesos rápidos mínimos):** PASS. Renderiza únicamente `/pedidos` (`Pedidos pendientes`) y `/laboratorio` (`Laboratorio`).
- **`AC07` (responsividad y modo oscuro):** PASS. Sin desbordamiento horizontal en `1920×1080`, `1366×768`, `820×1024`, `768×1024`, `390×844` (`kpiHeights: 64px`, primer pedido urgente completamente visible en `y <= 623px` por encima de la barra móvil inferior y altura táctil de `Ver →` de `44px`) y `320×680`. Tema claro y oscuro verificados en escritorio (`1920×1080`) y móvil (`390×844`).
- **`AC08` (diagnóstico colapsado por defecto):** PASS. `<details id="panel-diagnostico-sistema">` inicia cerrado (`open === false`), contiene `Sistema disponible` en el HTML SSR y se despliega mediante teclado (`Enter`) mostrando todos los metadatos reales.
- **`AC09` y `AC10` (estados dinámico vacío, sin urgentes, fallo parcial y backend offline):** PASS. Verificados mediante intercepción controlada en `/api/lab/*` al pulsar `Actualizar ahora`: vacío total (`0 / 0 / 0 / 0` + `No hay pedidos pendientes`), sin urgentes con activos (`12 / 4 / 2 / 0` + `Sin pedidos urgentes en este momento`), fallo parcial (KPIs conservan `38 / 2 / 30 / 3` + banner de error en urgentes y recuperación a estado sano al pulsar `Reintentar`), y backend no disponible (`Backend: No disponible`, KPIs mostrando `—` en lugar de `0`, botón `Reintentar`).
- **`AC11` (integridad y red/consola):** PASS. Cero errores de consola JS, cero excepciones no controladas y cero errores HTTP 5xx inesperados durante el recorrido completo.
- **`AC12` (no regresión de rutas existentes):** PASS. `/pedidos`, `/pedidos/demo-order-ship-overdue` y `/laboratorio` operan correctamente tras el cambio.

---

## 4. Diferencias respecto a la referencia visual

- La referencia HTML usaba cifras estáticas de ejemplo y una insignia fija de estado en el topbar sin lógica reactiva de fallo/reintento.
- La implementación productiva consume los datos reales de `/api/lab/summary`, `/api/lab/orders?queue=urgent&limit=6` y `/health/ready`, conserva la barra lateral (`AppShell`) y el selector de tema `sistema / claro / oscuro` introducidos en `v01`/`v02`, y traduce la información técnica a `<details>` colapsable por defecto con acción real `Actualizar ahora`.

---

## 5. Problemas detectados

- **Visual menor en `820×1024` (sin desbordamiento):** en filas con IDs UUID largos (`ship-near-be593669-...`), al envolver la línea de metadatos a la segunda línea en tableta puede quedar el separador `·` al inicio de la segunda línea (`· SIM-1 · 2 piezas`). No genera scroll ni truncamiento; fácil de refinar en un ajuste tipográfico futuro agrupando cada token con su separador.
- **Sin incidencias funcionales ni incumplimientos de `AC01`–`AC12`.**

---

## 6. Limitaciones

- La carga inicial de métricas del servidor (`/` SSR) depende de `APP_ENV`, `ML_MODE`, `/health/ready` y los endpoints `/api/lab/*`; en modo offline completo al inicio del render, `Actualizar ahora`/`Reintentar` reconsulta el BFF cliente + `router.refresh()` para recuperar sin recargar manualmente.
- No se introducen sondeos periódicos automáticos (polling) en `/`; la actualización se ejecuta al navegar/refrescar o bajo demanda desde `Diagnóstico del sistema` / `Reintentar`.

---

## 7. Recomendaciones para futuras iteraciones

1. **Rediseño de `/laboratorio`:** homologar la pantalla `/laboratorio` con `.orders-scope`, botones y espaciado consistente de LUMAES.
2. **Agrupación limpia de metadatos en filas angostas:** agrupar ID y SKU para evitar que un punto medio `·` quede huérfano al principio de línea al hacer wrap en UUIDs largos (`820×1024`).
3. **Favicon global (`icon.svg`):** pendiente global ya anotado en `v02` para evitar peticiones `404` automáticas a `/favicon.ico`.

---

## 8. Pendientes de backend

*(Sin cambios introducidos en backend; se documentan para futuras iteraciones reales cuando apliquen:)*
- Endpoint dedicado de salud ampliada que reporte estado real de Worker/Redis, estado OAuth verificado de la cuenta de Mercado Libre y marca de tiempo real de última sincronización de pedidos/webhooks.
- Consulta o endpoint nativo optimizado para cola `urgent` a gran escala cuando el volumen de pedidos supere el tope actual de composición en el BFF.

---

## 9. Capturas reales (resolución original sin escalado)

### Vistas normales por resolución (`1920×1080`, `1366×768`, `820×1024`, `390×844`)
![Escritorio 1920x1080 normal](./capturas/01-escritorio-normal-1920x1080.png)

![Portatil 1366x768 normal](./capturas/02-portatil-normal-1366x768.png)

![Tableta 820x1024 normal](./capturas/03-tableta-normal-820x1024.png)

![Movil 390x844 normal](./capturas/04-movil-normal-390x844.png)

### Modo oscuro (`1920×1080` y `390×844`)
![Modo oscuro escritorio 1920x1080](./capturas/05-escritorio-oscuro-1920x1080.png)

![Modo oscuro movil 390x844](./capturas/06-movil-oscuro-390x844.png)

### Diagnóstico desplegado (`AC08`) y estados operativos (`AC09`–`AC10`)
![Diagnostico abierto 1920x1080](./capturas/07-diagnostico-abierto-1920x1080.png)

![Estado vacio 1920x1080](./capturas/08-estado-vacio-1920x1080.png)

![Estado sin urgentes 1920x1080](./capturas/09-estado-sin-urgentes-1920x1080.png)

![Estado error parcial 1920x1080](./capturas/10-estado-error-parcial-1920x1080.png)

![Estado backend no disponible 1920x1080](./capturas/11-estado-no-disponible-1920x1080.png)

### No regresión en Pedidos pendientes y Laboratorio (`AC12`)
![No regresion en Pedidos 1920x1080](./capturas/12-no-regresion-pedidos-1920x1080.png)

![No regresion en Laboratorio 1920x1080](./capturas/13-no-regresion-laboratorio-1920x1080.png)
