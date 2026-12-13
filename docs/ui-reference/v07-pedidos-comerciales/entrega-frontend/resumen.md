# Entrega Frontend — `v07-pedidos-comerciales` (`/pedidos`)

**Especificación:** [spec.md](../entrada/spec.md)  
**Referencias visuales:** [referencia.png](../entrada/referencia.png) · [referencia.html](../entrada/referencia.html)  
**Contratos y auditoría:** [handoff-ui-v07-pedidos.md](../../../auditoria/f10-2a-preparacion-frontend/handoff-ui-v07-pedidos.md) · [contratos-administrativos.md](../../../auditoria/f10-2a-preparacion-frontend/contratos-administrativos.md) · [guia-entorno-antigravity.md](../../../auditoria/f10-2a-preparacion-frontend/guia-entorno-antigravity.md) · [datos-testing-frontend.md](../../../auditoria/f10-2a-preparacion-frontend/datos-testing-frontend.md) · [seguridad-aislamiento.md](../../../auditoria/f10-2a-preparacion-frontend/seguridad-aislamiento.md)  
**Ruta implementada:** `/pedidos`  
**Alcance implementado:** exclusivamente `apps/web/` (componentes, vista y pruebas unitarias) y la documentación/evidencias de `docs/ui-reference/`, conservando intactos el resto de módulos (`/`, `/productos`, `/laboratorio`, `/integracion/mercadolibre`, `/pedidos/[id]`, `/login`), los cambios locales previos de F10.2A, backend `apps/api`, BFF (`/api/admin/[...parts]`), contratos `@lumaes/contracts`, Prisma/PostgreSQL, Redis, Worker, Renew, Docker, WireMock y scripts de infraestructura.

---

## 1. Cambios implementados

### A. Guardia en servidor y selección independiente de fuente (`contract-sales-server.ts`, `pedidos/page.tsx`, `PedidosHubClient.tsx`, `pedidos/loading.tsx`)
- **Disponibilidad exclusivamente server-side (`isContractSalesAuthorizedServer`):** valida mediante `@lumaes/config` (`requireTesting` + `localResources(env).simulation`) y el entorno privado (`FRONTEND_TEST === 'private'`, `ML_MODE === 'disabled'`, `host === 'web:3000'`). Si la petición llega con otro `host` (por ejemplo `localhost:3000`) o fuera de F10.2A, `PedidosPage` conserva la experiencia histórica (`<OrdersWorkspace>`) sin exponer **Contrato de prueba** ni consultar `/api/admin/sales`.
- **Selector independiente de vista (`Contrato de prueba` / `Laboratorio`):** ubicado dentro de `/pedidos` sin añadir pestañas al menú lateral (`AppShell.tsx` permanece intacto):
  - En el perfil F10.2A privado abre por defecto **Contrato de prueba** (`resolveInitialPedidosSource`), salvo enlaces profundos históricos con `?queue=...`, `?selected=...` o `?fuente=laboratorio`, que conservan **Laboratorio**.
  - Enlaces aislados: cambiar entre fuentes cancela lecturas obsoletas (`AbortController`) y nunca fusiona resultados, contadores ni filtros entre fuentes. Al entrar a **Laboratorio** desde Contrato, carga bajo demanda `/api/lab/summary`, `/api/lab/orders?limit=20` y `/api/lab/listing-rules` y renderiza íntegro `<OrdersWorkspace>`.
  - Nunca realiza fallback silencioso hacia **Laboratorio** cuando falla `GET /api/admin/sales`.
  - El botón **Actualizar consulta** en la cabecera repite la lectura `GET /api/admin/sales` con los filtros y página vigentes, sin activar sincronización externa.

### B. Contrato ejecutable, zona horaria CDMX, precisión decimal y manejo de errores (`apps/web/lib/contract-sales.ts`)
- **Consumo y decodificación estricta:** utiliza `GET /api/admin/sales` (`credentials: 'same-origin'`, `cache: 'no-store'`) sin cabeceras de identidad; lee texto antes de parsear para tolerar respuestas sin cuerpo y valida íntegramente el payload con `readSales` (`SalesList`) de `@lumaes/contracts`, exigiendo `source === 'contract'`, `environment === 'testing'`, `commercial === false` y `automationAllowed === false`.
- **Preservación de precisión sin `Number`/`parseFloat`:** identificadores `external`, `pack`, `shipment`, `payments[].id`, `payments[].order`, `units` e importes (`total`, `paid`, `payments[].amount`, `payments[].paid`) se procesan y formatean íntegramente como cadenas (`formatDecimalAmountString`, `formatContractMoney`).
- **Conversión exacta de fechas `America/Mexico_City` → UTC (`mexicoLocalYmdToUtcStartIso`, `inclusiveEndYmdToMexicoUtcExclusiveIso`):** calcula límites diarios mediante `Intl.DateTimeFormat` para `from` (inicio inclusivo local 00:00:00) y `to` (día siguiente exclusivo en formato ISO UTC), sin desfases horarios fijos y etiquetando claramente que corresponden a **Observada** (no fecha de compra).
- **Paginación backend y acotamiento de errores (`computePaginationBounds`, `classifyAdminSalesHttpError`):**
  - Tamaño de página por defecto `10` (opciones `10`, `20`, `50`), desplazamiento acotado a `offset <= 10000` (aviso para acotar período al alcanzar el techo) y recuperación controlada de rango cuando el total disminuye entre consultas sin entrar en bucles.
  - Clasificación diferenciada para `400` (parámetros), `401` (sesión expirada con limpieza de filas obsoletas y enlace a `/login`), `403` (acceso denegado sin fallback), `404` (ruta no disponible), `405` (método no permitido), `503` (indisponibilidad temporal), `504` (tiempo de espera agotado) y error de contrato ante JSON malformado o rechazo de `readSales`. Nunca presenta un error como `0` ventas.

### C. Bandeja de Contrato de prueba, filtros combinables, resumen `Ver` sin N+1 y responsividad (`apps/web/components/ContractSalesView.tsx`, `StatusBadges.tsx`)
- **Franja de seguridad permanente:** muestra en todo momento **«Solo lectura»**, **«Contrato de prueba»**, **«Testing»** y **«Comercial deshabilitado»** con nota de proyecciones sintéticas locales (en estado normal, vacío y errores).
- **Filtros combinados e invertidos en servidor:** barra principal con **Identificador exacto** (`1–30` dígitos sin espacios), **Estado de la orden**, **Estado de algún pago**, panel colapsable **Más filtros** (**Revisión**, **Calidad de datos**, **Observada desde** y **Observada hasta (incl.)**), validación previa al envío, chips removibles con foco restaurado por teclado y botón **Limpiar**.
- **Tabla compacta (`>= 1024px`) y tarjetas responsivas (`< 1024px`):**
  - Ocho columnas en escritorio: **Orden / observación** (con botón **Copiar**), **Estado de orden**, **Pago registrado** (múltiples pagos / distintos / `Sin pagos`), **Líneas / unidades**, **Paquete / envío** (en tabla `>= 1280px` y también en resumen expandido para portátil), **Total de orden**, **Revisión / calidad** independientes y **Ver**.
  - `Ver` expande en línea un **resumen provisional** con datos ya presentes en la fila (`observed`, `synced`, `updated`, `paid`, `pack`, `shipment`, `cancellation`, `reasons` y detalle por pago `#id · estado · monto`) sin ejecutar llamadas individuales N+1 ni enlazar IDs de contrato al detalle histórico v01–v06.
  - Ajuste puntual en `StatusBadges.tsx`: prop opcional `wrap = false` en `CompactTag` para permitir el ajuste en varias líneas cuando lleguen estados crudos desconocidos largos sin alterar otras vistas.

---

## 2. Archivos creados y modificados

Todos los archivos productivos modificados o añadidos residen estrictamente en `apps/web/`:
- **Creados:**
  - `apps/web/lib/contract-sales-server.ts`
  - `apps/web/lib/contract-sales.ts`
  - `apps/web/lib/contract-sales.test.ts`
  - `apps/web/components/ContractSalesView.tsx`
  - `apps/web/components/PedidosHubClient.tsx`
- **Modificados:**
  - `apps/web/app/pedidos/page.tsx`
  - `apps/web/app/pedidos/loading.tsx`
  - `apps/web/components/StatusBadges.tsx`

*(Documentación e intercambio actualizados dentro de `docs/ui-reference/`: `README.md`, `v07-pedidos-comerciales/entrega-frontend/` y `intercambio/v07-pedidos-comerciales-entrega.zip`. Todos los archivos previos de F10.2A — incluidos `packages/contracts/src/admin-sales.ts`, `apps/web/app/api/admin/`, `apps/api/src/admin-sales.ts`, `scripts/frontend-testing.ps1` y docs — se conservaron sin alteraciones.)*

---

## 3. Contratos y campos utilizados

- **Endpoint BFF consumido:** `GET /api/admin/sales` (`credentials: 'same-origin'`, `cache: 'no-store'`).
- **Esquema ejecutable:** `readSales` y tipo `SalesList` importados directamente desde `@lumaes/contracts` (`packages/contracts/src/admin-sales.ts`).
- **Parámetros enviados según estado activo:** `limit` (`10 | 20 | 50`), `offset` (`0..10000`), `external`, `status`, `payment`, `review` (`true | false`), `incomplete` (`true | false`), `from`, `to`. Sin claves vacías ni repetidas.
- **Campos presentados:** nivel raíz (`source`, `commercial`, `environment`, `automationAllowed`, `limit`, `offset`, `total`, `rows`) y por fila (`external`, `status`, `pack`, `shipment`, `currency`, `total`, `paid`, `payments[]`, `cancellation`, `quality`, `reconcile`, `reasons`, `synced`, `observed`, `updated`, `lineCount`, `units`).

---

## 4. Diferencias respecto a la referencia visual (`referencia.png` / `referencia.html`)

- **Controles de demostración excluidos:** no se incluyeron los conmutadores ficticios de escenario/perfil presentes en el HTML autónomo; todos los datos provienen de `GET /api/admin/sales` sobre PostgreSQL real de testing.
- **Conversión exacta de fechas:** a diferencia del desfase horario fijo orientativo mostrado en el prototipo HTML para diciembre de 2026, el frontend convierte `from` y `to` en tiempo real para `America/Mexico_City` respetando cambios de horario.
- **Campos ausentes en el listado real:** no se muestran datos de comprador, SKU por artículo, nombres de producto ni urgencia de despacho en filas del contrato porque no forman parte de `SalesList` (`v07`). El resumen al pulsar **Ver** muestra exclusivamente la información recibida en la fila (indicando explícitamente que el detalle comercial completo corresponde a `v08`).
- **Selector de fuente:** mantenido en la parte superior de `/pedidos` respetando la apariencia del entorno LUMAES sin modificar el menú lateral existente.

---

## 5. Validaciones ejecutadas y resultados

Todas las verificaciones se ejecutaron sobre el código final sin alteraciones posteriores, empleando el entorno aislado **`lumaui102`** y la suite de regresión **`lumareg102`** (sin limpiar Docker ni tocar `lumaes-manager` habitual):

### A. Build, Typecheck, Lint y Regresión completa
- **`./scripts/frontend-testing.ps1 build` (`lumaui102:test`) y `build -Regression` (`lumareg102:test`):** compilación exitosa (`prisma generate`, `pnpm build` en `7 of 8 workspace projects` y `next build` de `apps/web`).
- **`pnpm typecheck` (ejecutado en contenedor `lumaui102:test`):** `Scope: 7 of 8 workspace projects` → `Done` (`0` errores).
- **`pnpm lint` (ejecutado en contenedor `lumaui102:test`):** `eslint apps packages tests` → código de salida `0`.
- **Suite unitaria específica (`apps/web/lib/contract-sales.test.ts` en `lumaui102:test`):** **`1/1` archivo · `11/11` pruebas aprobadas**, cubriendo decodificación `readSales` sobre muestra real `9007199254740993123`, rechazo de contrato/JSON inválido, conservación decimal/IDs largos sin pérdida de precisión, múltiples pagos/estados desconocidos, límites de paginación (`50+4`, techo `10000` y recuperación de rango), conversión CDMX→UTC, chips, clasificación `400/401/403/404/405/503/504` y guardas server-side.
- **Suite completa de regresión en `lumareg102` (`test -Regression` + `scenarios -Regression`):** **`24/24` archivos · `406/406` pruebas aprobadas** (`395` base intactas + `11` nuevas de frontend `v07`) y **`79/79` escenarios comerciales aprobados** (`PASS A` .. `PASS guia-rechazada`).

### B. Recorrido E2E real en Chromium aislado (`lumaui102-browser:test`) contra BFF → Fastify → PostgreSQL (sin interceptar respuestas)
1. **Perfil `normal` (`54` órdenes) y verificación final `check -Data normal`:**
   - Autenticación real `/login` (`lumaes_session` `HttpOnly`, `SameSite=Strict`) y apertura por defecto en **Contrato de prueba** con las 4 etiquetas de seguridad visibles.
   - Comprobación de paginación real `1–50 de 54` → `Siguiente →` → `51–54 de 54` (`Siguiente →` deshabilitado) y retorno a `10` por página.
   - Búsqueda exacta `9007199254740993123` (`3 / 6`, `Paq. 801`, `Envío 91`, `$299.94 MXN`), `9007199254740993124` (paquete compartido `Paq. 801`, `Envío 91`, `Pago requerido`, `Pendiente`), `9007199254740993125` (`Sin referencia` y `Sin ref. de envío`), `9007199254740993128` (`Cancelada`, `No disponible`, `Por revisar`, `Información incompleta`) y validación cliente de ID inválido (`abc-123`) sin petición al servidor.
   - Filtros combinados (`status=paid` + `review=true`), chip removible, filtro de fecha CDMX (`from` / `to`), expansión inline **Ver** con **`0` llamadas N+1** (`/api/admin/sales/*`), estado vacío por filtros (`No hay coincidencias`) y conmutación bidireccional a **Laboratorio** conservando el historial previo intacto.
   - **No regresión visual y funcional comprobada** en `/`, `/productos`, `/laboratorio`, `/integracion/mercadolibre` y `/pedidos/demo-order-ship-overdue`.
   - `check -Data normal` posterior a las validaciones finales: `Chromium BFF SQL OK normal 54`.
2. **Perfil `empty` (`0` órdenes):** mensaje **«No hay ventas registradas»** con franja de seguridad y sin errores en `lumaui102`.
3. **Perfil `exceptions` (`54` órdenes con excepciones):** filtros `incomplete=true` (`Información incompleta`), `payment=pending` (`Pendiente`) y `payment=cancelled` verificados contra backend real.
4. **Indisponibilidad real (`cut` → `503` y `resume`) y sesión expirada real (`logout` → `401`):**
   - Bajo corte real (`./scripts/frontend-testing.ps1 cut`), `/api/admin/sales` respondió HTTP `503`, mostrando **«No se pudieron consultar las ventas»** y **Reintentar consulta** sin confundirlo con `0` ventas; restituido con `resume`.
   - Tras revocar realmente la sesión (`POST /api/auth/logout`) y pulsar **Actualizar consulta**, `/api/admin/sales` devolvió HTTP `401`, limpiando la tabla y mostrando **«Sesión administrativa expirada»** y enlace a `/login`.
5. **Teclado, objetivos táctiles y aislamiento de host (`verify-v07-a11y.cjs`):**
   - Transferencia de foco por teclado al eliminar chips (`Enter` / `Space` → siguiente chip → **Limpiar**) verificada.
   - Alturas táctiles en móvil `390x844` confirmadas `>= 44px` (`ver=44`, `ext=44`, `search=44`) y `0px` de desbordamiento horizontal en `1920x1080`, `1366x768`, `820x1024`, `390x844` y `320x640`.
   - Petición con cabecera `Host: localhost:3000`: `GET /api/admin/sales` devolvió `HTTP 403` y `/pedidos` realizó fallback SSR a la vista histórica sin mostrar **Contrato de prueba**.

*(Cobertura combinada: los casos `400`, `404`, `405`, `504` y payload malformado/incompleto de contrato que no se reproducen naturalmente sin interceptar respuestas en el perfil estable fueron validados en `apps/web/lib/contract-sales.test.ts`; la verificación E2E de UI se ejecutó íntegramente sin interceptación de red.)*

---

## 6. Evidencias visuales (`capturas/`)

- Escritorio (`1920x1080`): [01-escritorio-normal-1920x1080.png](./capturas/01-escritorio-normal-1920x1080.png)
- Portátil (`1366x768`): [02-portatil-1366x768.png](./capturas/02-portatil-1366x768.png)
- Tableta (`820x1024`): [03-tableta-820x1024.png](./capturas/03-tableta-820x1024.png)
- Móvil (`390x844` filtros y tarjetas expandidas): [04-movil-390x844.png](./capturas/04-movil-390x844.png) · [04b-movil-tarjetas-390x844.png](./capturas/04b-movil-tarjetas-390x844.png)
- Tema oscuro (escritorio y móvil): [05-oscuro-escritorio-1920x1080.png](./capturas/05-oscuro-escritorio-1920x1080.png) · [05b-oscuro-movil-390x844.png](./capturas/05b-oscuro-movil-390x844.png)
- Filtros activos y resumen provisional `Ver`: [06-filtros-activos-resumen-1920x1080.png](./capturas/06-filtros-activos-resumen-1920x1080.png)
- Estado vacío y errores reales (`503` y `401`): [07a-estado-vacio-1920x1080.png](./capturas/07a-estado-vacio-1920x1080.png) · [07b-error-503-real-1920x1080.png](./capturas/07b-error-503-real-1920x1080.png) · [07c-error-401-sesion-1920x1080.png](./capturas/07c-error-401-sesion-1920x1080.png)
- No regresión en rutas y fuente **Laboratorio**: [08-no-regresion-inicio-1920x1080.png](./capturas/08-no-regresion-inicio-1920x1080.png) · [09-no-regresion-productos-1920x1080.png](./capturas/09-no-regresion-productos-1920x1080.png) · [10-no-regresion-laboratorio-1920x1080.png](./capturas/10-no-regresion-laboratorio-1920x1080.png) · [11-no-regresion-integracion-1920x1080.png](./capturas/11-no-regresion-integracion-1920x1080.png) · [12-no-regresion-detalle-lab-1920x1080.png](./capturas/12-no-regresion-detalle-lab-1920x1080.png) · [13-fuente-laboratorio-conservada-1920x1080.png](./capturas/13-fuente-laboratorio-conservada-1920x1080.png)

---

## 7. Problemas detectados y correcciones realizadas

- **Glifo faltante en botón de actualización:** el carácter Unicode `↻` renderizaba un rectángulo faltante en la tipografía monoespaciada dentro de Chromium Linux; se sustituyó en `PedidosHubClient.tsx` por un icono SVG vectorial nítido que anima al actualizar (respetando `motion-reduce`).
- **Salto de línea de etiquetas de seguridad en portátil/móvil:** la secuencia con puntos intermedios dejaba `· Comercial deshabilitado` al inicio de la segunda línea en `1366x768` y `390x844`; se transformaron `Testing` y `Comercial deshabilitado` en insignias compactas independientes dentro de `ContractSalesView.tsx`.

---

## 8. Limitaciones, bloqueos y recomendaciones para futuras iteraciones

- **Limitación operativa de herramientas en host Windows:** `pwsh` (PowerShell 7) no está disponible en el host; los comandos de `./scripts/frontend-testing.ps1` se ejecutaron mediante Windows PowerShell 5.1 (`-ExecutionPolicy Bypass -File`). Asimismo, para evitar interferencias GUI en entorno automatizado, la verificación E2E se ejecutó en el navegador aislado oficial `lumaui102-browser:test` sobre `http://web:3000` (en lugar de abrir manualmente Edge en `https://127.0.0.1:3447/login`), y las validaciones `pnpm typecheck`/`lint`/`vitest` se ejecutaron dentro de la imagen compilada `lumaui102:test`/`lumareg102`.
- **Estado final del entorno:** tras dejar `seed -Data normal` y pasar `check -Data normal`, `lumaui102` y `lumareg102` quedaron detenidos limpiamente conservando sus volúmenes y redes.
- **Pendientes reservados para fases/iteraciones posteriores (sin modificar en `v07`):**
  1. **`v08` (Detalle comercial de orden):** integrar `GET /api/admin/sales/{external}` para sustituir el resumen provisional **Ver** por el detalle completo por líneas, variantes, clasificación de personalización y estado logístico.
  2. **`v10` (KPIs / métricas):** incorporar indicadores agregados del contrato sin depender del conteo de la bandeja filtrada actual.
  3. **Búsqueda por texto/SKU y ordenamiento adicional:** requieren soporte explícito previo en el contrato `apps/api/src/admin-sales.ts` si se desea filtrar fuera de `external`, `status`, `payment`, `review`, `incomplete`, `from` y `to`.

---

## 9. Paquete de entrega

`D:\Desarrollo\LumaesManager\docs\ui-reference\intercambio\v07-pedidos-comerciales-entrega.zip`
