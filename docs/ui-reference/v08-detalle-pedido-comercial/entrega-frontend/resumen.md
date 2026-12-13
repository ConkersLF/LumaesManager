# Entrega Frontend — `v08-detalle-pedido-comercial` (`/pedidos/contrato/[external]`)

**Especificación:** [spec.md](../entrada/spec.md)  
**Referencias visuales:** [referencia.png](../entrada/referencia.png) · [referencia.html](../entrada/referencia.html)  
**Contratos y auditoría:** [handoff-ui-v08-detalle-pedido.md](../../../auditoria/f10-2a-preparacion-frontend/handoff-ui-v08-detalle-pedido.md) · [contratos-administrativos.md](../../../auditoria/f10-2a-preparacion-frontend/contratos-administrativos.md) · [guia-entorno-antigravity.md](../../../auditoria/f10-2a-preparacion-frontend/guia-entorno-antigravity.md) · [datos-testing-frontend.md](../../../auditoria/f10-2a-preparacion-frontend/datos-testing-frontend.md) · [seguridad-aislamiento.md](../../../auditoria/f10-2a-preparacion-frontend/seguridad-aislamiento.md) · [pendientes.md](../../../auditoria/f10-2a-preparacion-frontend/pendientes.md)  
**Ruta implementada:** `/pedidos/contrato/[external]`  
**Alcance implementado:** exclusivamente `apps/web/` y la documentación/evidencias de `docs/ui-reference/`, conservando íntegros los cambios locales de F10.2A y v07, la experiencia histórica del Laboratorio (`/pedidos?fuente=laboratorio` y `/pedidos/[id]`), `/` , `/productos`, `/laboratorio`, `/integracion/mercadolibre`, backend (`apps/api`), BFF, contratos compartidos, Prisma, Redis, Worker, Renew, Docker, WireMock y scripts operativos.

---

## 1. Cambios implementados y rutas utilizadas

### A. Ruta separada `/pedidos/contrato/[external]` y guardas en servidor (`app/pedidos/contrato/[external]/page.tsx`, `loading.tsx`)
- **Separación inequívoca frente a `/pedidos/[id]`:** el segmento estático `contrato` precede al dinámico `[id]`, garantizando que las órdenes comerciales de contrato consulten `/pedidos/contrato/[external]` mientras los identificadores del Laboratorio siguen resolviéndose en `/pedidos/[id]` sin cruces entre fuentes.
- **Protección de sesión y ámbito privado F10.2A:** cubierta por `proxy.ts` (`'/pedidos/:path*'`) + `await requireAdmin()` + `isLabAuthorizedEnv()` + reutilización exacta de `isContractSalesAuthorizedServer(await headers())` (`requireTesting`, `localResources(env).simulation`, `FRONTEND_TEST === 'private'`, `ML_MODE === 'disabled'`, `host === 'web:3000'`). Ante peticiones fuera de perfil o con host distinto (`localhost:3000`), la página muestra un aviso seguro **«Consulta de detalle de contrato no disponible»** con enlace de regreso a `/pedidos`, sin invocar `/api/admin/sales` ni desviar al Laboratorio.
- **Retorno seguro sin open redirect (`parseSafeContractReturnHref` / `buildContractDetailHref`):** el enlace **Ver** de `ContractSalesView.tsx` transmite los parámetros de filtros y paginación acotados en `?volver=...`. El servidor valida estrictamente con lista blanca positiva (`^[a-zA-Z0-9=&_.%-]{1,600}$` reconstruido mediante `parseInitialContractQuery` + `buildContractPageBrowserQuery`) para volver siempre a `/pedidos?fuente=contrato...`, rechazando esquemas, rutas externas o caracteres de control.

### B. Contrato ejecutable, validación previa y presentadores de dominio (`apps/web/lib/contract-sales.ts`)
- **Decodificador y lectura (`fetchAdminSaleDetail`, `decodeContractSaleDetailPayloadText`):**
  - Valida antes de consultar que `external` cumpla `/^\d{1,30}$/` (`isValidContractExternalId`); si no es válido, muestra error `400` local sin ejecutar `fetch`.
  - Consulta `GET /api/admin/sales/{external}` con ruta relativa, `credentials: 'same-origin'`, `cache: 'no-store'`, codificando el segmento (`encodeURIComponent`) y gestionando concurrencia/navegación con `AbortController` + contador de secuencia (`reqSeqRef`).
  - Decodifica mediante `readDetail` y el tipo `SaleDetail` desde `@lumaes/contracts`, exigiendo `source === 'contract'`, `environment === 'testing'`, `commercial === false`, `automationAllowed === false`, `order.automationAllowed === false` y `order.external === expectedExternal`.
- **Precisión decimal y reglas estrictas de presentación:**
  - Cero uso de `Number` o `parseFloat` para identificadores, cantidades ni importes (`formatDecimalAmountString`, `formatContractDetailMoney`).
  - `formatContractDetailMoney` evita asignar el símbolo `$` cuando `currency === null` (`"299.94 · moneda no informada"`) o ante códigos desconocidos (`"1,234.50 EUR"`), y distingue explícitamente `'0'` (`$0 MXN`) de `null` (`No disponible`).
  - Clasificación de líneas conservando valores exactos: `engraving -> Con grabado`, `standard -> Estándar`, `unknown -> Sin determinar`, `ambiguous -> Ambigua`, nunca degradando `unknown`/`ambiguous` a estándar.
  - Diferenciación explícita de `404 missing`, `404 route` y `404` sin cuerpo, además de `400`, `401`, `403`, `405` vacío, `503`, `504`, error de contrato y fallo de red, borrando cualquier estado previo al cambiar de orden o fallar la lectura.

### C. Componentes de detalle y actualización de bandeja v07 (`ContractOrderDetailClient.tsx`, `ContractSalesView.tsx`)
- **`ContractOrderDetailClient.tsx`:** implementa las seis secciones especificadas respetando diseño claro/oscuro y jerarquía de columnas (`overview` horizontal arriba; en escritorio 2 columnas con **Productos y variantes**, **Integridad y revisión** y **Marcas temporales (CDMX)** a la izquierda, **Pagos** y **Paquete y logística** a la derecha; en tableta y móvil una columna con tarjetas por línea):
  - Cabecera con **← Volver a pedidos**, breadcrumb `Operación / Pedidos / Detalle`, botón **Actualizar consulta** con icono SVG y franja de seguridad permanente visible en carga, éxito y errores.
  - Identificador completo seleccionable con botón **Copiar ID**, confirmación accesible y respaldo manual cuando no existe portapapeles.
  - Distinción explícita entre importe de orden registrado e importe efectivamente pagado, líneas individuales sin agrupar por SKU, pagos individuales sin asumir liquidación ni moneda, las tres variantes de paquete/envío/proyección logística y marcas temporales formateadas en `America/Mexico_City`.
- **`ContractSalesView.tsx`:** sustituye el resumen inline provisional y la expansión de fila por navegación directa de **Ver** hacia `/pedidos/contrato/[external]` (tanto en la tabla de escritorio como en las tarjetas móviles), manteniendo intactos filtros, paginación y cero llamadas N+1 desde la bandeja. A resoluciones `1024px–1279px` muestra `Paq.` y `Envío` en texto secundario compacto dentro de la primera columna para conservar la visibilidad al ocultarse la columna `Paquete / envío` (`xl:table-cell`).

---

## 2. Archivos creados y modificados

Modificaciones productivas limitadas estrictamente a `apps/web/`:
- **Creados:**
  - `apps/web/components/ContractOrderDetailClient.tsx`
  - `apps/web/app/pedidos/contrato/[external]/page.tsx`
  - `apps/web/app/pedidos/contrato/[external]/loading.tsx`
- **Modificados:**
  - `apps/web/lib/contract-sales.ts`
  - `apps/web/lib/contract-sales.test.ts` (`4` nuevas pruebas unitarias específicas de `v08`, sumando `15` en el archivo)
  - `apps/web/components/ContractSalesView.tsx`

*(Documentación e intercambio actualizados en `docs/ui-reference/README.md`, `docs/ui-reference/v08-detalle-pedido-comercial/entrega-frontend/` y `docs/ui-reference/intercambio/v08-detalle-pedido-comercial-entrega.zip`. Se conservaron intactos todos los archivos de F10.2A y las entregas anteriores `v01`–`v07`.)*

---

## 3. Contratos y campos utilizados

- **Endpoint consumido:** `GET /api/admin/sales/{external}` (sin parámetros de consulta).
- **Esquema ejecutado:** `readDetail` y `SaleDetail` (`@lumaes/contracts`, `packages/contracts/src/admin-sales.ts`).
- **Campos presentados:** raíz (`commercial`, `environment`, `source`, `automationAllowed`) y `order` (`external`, `status`, `pack`, `shipment`, `currency`, `total`, `paid`, `payments[]` con `id`, `order`, `status.raw`, `status.known`, `amount`, `paid`, `currency`, `approved`; `cancellation`, `quality`, `reconcile`, `reasons[]`, `synced`, `observed`, `updated`, `automationAllowed`, `lineCount`, `units`, `lines[]` con `item`, `variation`, `sku`, `quantity`, `price`, `currency`, `classification`, `quality`, y `logistics` con `external`, `status`, `substatus`, `mode`, `logisticType`, `updated`, `observed`, `reconcile`).

---

## 4. Análisis de tipografía observada en v07 y v08

Al inspeccionar `apps/web/app/styles.css` (línea `181`) y ejecutar diagnósticos de `fontconfig` directamente dentro del contenedor `lumaui102-browser:test` (`fc-match sans-serif`, `fc-match 'Segoe UI'`, `fc-list : family`), se comprobó:
- La configuración CSS real de la aplicación ya define `font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;`.
- La apariencia monoespaciada observada en las capturas de `v07` (y mantenida en `v08`) proviene exclusivamente del contenedor Linux aislado `lumaui102-browser:test`, donde `fontconfig` resuelve tanto `sans-serif` como `'Segoe UI'` hacia `LiberationMono-Regular.ttf ("Liberation Mono")` por ausencia de alias/paquete de fuentes sans por defecto.
- Conforme a la especificación, **no se modificó la tipografía global** ni se alteraron paquetes o estilos fuera del alcance de `v08`. En navegadores reales de Windows/macOS (Edge/Chrome) la hoja de estilos aplica la pila sans-serif del sistema operativo.

---

## 5. Diferencias respecto a la referencia visual (`referencia.png` / `referencia.html`)

- **Controles demostrativos eliminados:** no se incluyeron el selector interactivo de escenarios locales ni la botonera/logo estático del HTML autónomo.
- **Orden real de líneas persistidas:** en la base de datos de testing (`lumaui102`), las líneas de `9007199254740993123` se ordenan por UUID ascendente (`ALUMINIO-2`, `BAMBU-1`, `BAMBU-7`, o `BAMBU-1`, `BAMBU-7`, `ALUMINIO-2` según generación de semilla) reflejando directamente la respuesta de `GET /api/admin/sales/{external}` en lugar del orden fijo de ejemplo del HTML.
- **Ancho de enfoque en tarjetas de error:** el encabezado de error enfocado al fallar consulta utiliza ajuste `w-fit mx-auto` para ceñir el indicador de foco al texto en lugar de extenderse al ancho completo del contenedor.

---

## 6. Validaciones ejecutadas y resultados

Todas las comprobaciones se ejecutaron sobre la versión final del código (sin modificaciones posteriores):

### A. Build, Typecheck, Lint y Regresión completa (`lumaui102:test` y `lumareg102`)
- **`./scripts/frontend-testing.ps1 build` (`lumaui102:test`) y `build -Regression` (`lumareg102:test`):** compilación exitosa (`prisma generate`, `pnpm build` y `next build` generando la ruta dinámica `/pedidos/contrato/[external]`).
- **`pnpm typecheck` (`lumareg102:test`):** `7 of 8 workspace projects` → `Done` (`0` errores).
- **`pnpm lint` (`lumareg102:test`):** `eslint apps packages tests` → código `0`.
- **Pruebas unitarias de `apps/web/lib/contract-sales.test.ts` (`lumareg102:test`):** **`1/1` archivo · `15/15` pruebas aprobadas** (`11` de v07 + `4` nuevas de `v08` que cubren `readDetail`, rechazo por `external` distinto o payload inválido, validación previa de `external`, `404 missing/route/neutro`, `400/401/403/405/503/504`, bloqueo de open redirects en `?volver=`, formato decimal/moneda `0` vs `null` vs `EUR` vs moneda null, y clasificaciones/logística).
- **Suite completa de regresión en `lumareg102` (`test -Regression` + `scenarios -Regression`):** **`24/24` archivos · `410/410` pruebas aprobadas** y **`79/79` escenarios comerciales aprobados**.

### B. Validación E2E real en navegador aislado (`lumaui102-browser:test`) sin interceptar respuestas
1. **Perfil `normal` y regresión (`normal_and_401` + `check -Data normal`):**
   - Acceso a `/pedidos` con **`0` consultas N+1** al cargar la bandeja.
   - Aplicación de filtros combinados (`Pagada` + `Requiere revisión`), clic en **Ver** hacia `/pedidos/contrato/...` y regreso con **← Volver a pedidos** conservando **Contrato de prueba**, chips y filas filtradas.
   - Búsqueda y navegación a `9007199254740993123`: solicitud única `GET /api/admin/sales/9007199254740993123`, comprobación de las `3` líneas (`BAMBU-1`, `BAMBU-7`, `ALUMINIO-2`, `3 / 6`, `$299.94 MXN`, `Paquete 801`, `Envío 91` `Enviado` `me2`, pago `#701` con `299.94 · moneda no informada`, `rule`, `Deshabilitada`), recarga de página y botón **Actualizar consulta**.
   - Órdenes de aceptación adicionales: `9007199254740993124` (paquete compartido `801`, datos independientes `$99.98 MXN`), `9007199254740993125` (ausencia de envío/logística explícita) y `9007199254740993128` (`Cancelada`, `Información incompleta`, importe `No disponible`, `buyer · test`).
   - ID inválido (`/pedidos/contrato/abc-123`): bloqueado localmente con **Identificador de orden inválido** sin disparar llamadas a `/api/admin/sales/*`.
   - Conservación intacta del Laboratorio (`/pedidos?fuente=laboratorio`, drawer y detalle histórico `/pedidos/demo-order-ship-overdue`).
   - Aislamiento de host con `Host: localhost:3000`: SSR de `/pedidos/contrato/9007199254740993123` mostró **Consulta de detalle de contrato no disponible** sin consultar el API ni el Laboratorio, y `GET /api/admin/sales/9007199254740993123` devolvió `HTTP 403`.
   - Comprobación responsiva (`1920x1080`, `1366x768`, `820x1024`, `390x844`, `320x640` sin desbordamiento horizontal, botones táctiles `>= 44px`, tema claro/oscuro) y `check -Data normal` final (`Chromium BFF SQL OK normal 54`).
2. **Sesión expirada real (`401`):** revocación real con `POST /api/auth/logout` y reintento en **Actualizar consulta** → `HTTP 401`, limpieza de vista y enlace **Ir a iniciar sesión**.
3. **Corte real de servicio (`503`):** bajo `./scripts/frontend-testing.ps1 cut` → `HTTP 503`, aviso **No se pudo consultar el detalle** y **Reintentar consulta** sin mostrar `0` artículos/pagos; restituido con `resume`.
4. **Orden no encontrada real (`404` en perfil `empty`):** consulta a `9007199254740993123` en `empty` → `HTTP 404` con **Orden no disponible** sin consultar el Laboratorio.
5. **Perfil `exceptions`:** comprobado con detalle sobre `9007199254740993123` y `9007199254740993128` + aislamiento de host `403`.

*(Cobertura por nivel de evidencia: las respuestas de contrato malformado, múltiples pagos, moneda extranjera/no informada, `405` sin cuerpo y `504` timeout se verificaron mediante pruebas unitarias en `contract-sales.test.ts` manteniendo cero interceptación de red durante los recorridos E2E.)*

---

## 7. Evidencias visuales (`capturas/`)

- Escritorio (`1920x1080`): [01-escritorio-normal-1920x1080.png](./capturas/01-escritorio-normal-1920x1080.png)
- Portátil (`1366x768`): [02-portatil-1366x768.png](./capturas/02-portatil-1366x768.png)
- Tableta (`820x1024`): [03-tableta-820x1024.png](./capturas/03-tableta-820x1024.png)
- Móvil (`390x844`, vista inicial y tarjetas completas): [04-movil-390x844.png](./capturas/04-movil-390x844.png) · [04b-movil-tarjetas-390x844.png](./capturas/04b-movil-tarjetas-390x844.png)
- Tema oscuro (escritorio y móvil): [05-oscuro-escritorio-1920x1080.png](./capturas/05-oscuro-escritorio-1920x1080.png) · [05b-oscuro-movil-390x844.png](./capturas/05b-oscuro-movil-390x844.png)
- Orden cancelada e incompleta (`9007199254740993128`): [06-orden-incompleta-cancelada-1920x1080.png](./capturas/06-orden-incompleta-cancelada-1920x1080.png)
- Errores reales (`404`, `503` y `401`): [07a-error-404-real-1920x1080.png](./capturas/07a-error-404-real-1920x1080.png) · [07b-error-503-real-1920x1080.png](./capturas/07b-error-503-real-1920x1080.png) · [07c-error-401-sesion-1920x1080.png](./capturas/07c-error-401-sesion-1920x1080.png)
- Regreso a `v07` conservando filtros: [09-regreso-v07-con-filtros-1920x1080.png](./capturas/09-regreso-v07-con-filtros-1920x1080.png)
- No regresión del detalle histórico (`/pedidos/demo-order-ship-overdue`): [10-no-regresion-detalle-lab-1920x1080.png](./capturas/10-no-regresion-detalle-lab-1920x1080.png)

---

## 8. Problemas detectados y soluciones

- **Expresión regular de control en ESLint (`no-control-regex`):** la validación inicial de `?volver=` utilizaba rangos `\u0000-\u001f`; se reemplazó en `contract-sales.ts` por una lista blanca positiva (`/^[a-zA-Z0-9=&_.%-]{1,600}$/`) equivalente y limpia.
- **Límite de frecuencia de login durante pruebas consecutivas (`429 login_limited`):** `admin-auth.ts` limita a 6 inicios de sesión cada 300s entre pruebas y scripts `seed`; se consolidaron las etapas en ventanas limpias respetando el límite sin alterar Redis ni la seguridad.
- **Ancho del contorno de foco en tarjetas de error:** al enfocar programáticamente `errorHeadingRef` tras un fallo, el `<h2 tabIndex={-1}>` abarcaba el ancho completo; se aplicó `mx-auto w-fit rounded px-2 py-0.5` en `ContractOrderDetailClient.tsx`.

---

## 9. Limitaciones y pendientes

- **Herramientas en el host Windows:** al no encontrarse `pwsh` en PATH, `./scripts/frontend-testing.ps1` se invocó con Windows PowerShell 5.1 (`-ExecutionPolicy Bypass -File`); la navegación automatizada se realizó en el navegador aislado oficial `lumaui102-browser:test` sobre `http://web:3000` (y las validaciones `typecheck`, `lint` y `vitest` dentro de `lumareg102:test`), sin abrir manualmente Edge interactivo sobre `https://127.0.0.1:3447/login`.
- **Pendientes reservados para iteraciones futuras (fuera de alcance `v08`):** integración operativa (`v09`), KPIs agregados del contrato (`v10`), nombres comerciales/direcciones o mensajería F11/F12 (no incluidos en `SaleDetail`), y búsqueda o filtros adicionales no soportados todavía por `apps/api/src/admin-sales.ts`.
- **Estado final de entornos:** `lumaui102` (tras `seed -Data normal` y `check -Data normal`) y `lumareg102` quedaron detenidos limpiamente conservando sus redes, volúmenes e imágenes.

---

## 10. Paquete de entrega

`D:\Desarrollo\LumaesManager\docs\ui-reference\intercambio\v08-detalle-pedido-comercial-entrega.zip`
