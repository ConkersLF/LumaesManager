# Entrega Frontend — `v04-productos-reglas` (Módulo separado Productos y personalización en `/productos`)

**Especificación:** [spec.md](../entrada/spec.md)  
**Referencias visuales:** [referencia.png](../entrada/referencia.png) · [referencia.html](../entrada/referencia.html)  
**Alcance implementado:** exclusivamente `apps/web/` para crear la vista independiente `/productos`, añadir su acceso autorizado en `AppShell`, extraer del `/laboratorio` la gestión duplicada de reglas sustituyéndola por enlaces contextuales a `/productos` y conservar intactos Inicio (`/`), Pedidos pendientes (`/pedidos`), Detalle (`/pedidos/[id]`) y las herramientas/escenarios de simulación del Laboratorio.

---

## 1. Cambios implementados

### A. Nueva ruta independiente `/productos` y control de acceso (`apps/web/app/productos/page.tsx`, `loading.tsx`, `AppShell.tsx`)
- **Ruta independiente verificada sin colisiones:** `apps/web/app/productos/page.tsx` (`force-dynamic`) aplica exactamente el mismo control de entorno en servidor que `/pedidos` y `/laboratorio`: `if (!isLabAuthorizedEnv()) notFound()`. Fuera de los ambientes autorizados (`development`, `testing`), la ruta responde `404` y no consulta ni expone datos de simulación ni secretos al navegador.
- **Carga de datos real existente:** reutiliza `loadLabListingRules()` (`GET /api/v1/lab/listing-rules` vía BFF interno), combina reglas base (`listing-guides.json`) y altas persistidas en PostgreSQL mediante el backend actual, deduplicando por identidad canónica `rule.id` sin sobrescribir ni inventar registros.
- **Navegación (`AppShell.tsx`):** se agregó únicamente la entrada `Productos y reglas` (`shortLabel: Productos`) bajo el grupo `ADMINISTRACIÓN`, renderizada solo cuando `labEnabled === true`, con soporte visual completo tanto en el sidebar de escritorio (`variant="orders" | "dashboard" | "products"`) como en la barra inferior móvil de 4 elementos adaptada (`min-w-0 flex-1 flex-col` en `< 640px`) para evitar recortes o desbordamientos a `320px` y `390px`.
- **Skeleton de carga (`apps/web/app/productos/loading.tsx`):** estructura inicial en `.orders-scope` con `aria-busy="true"` y marcador `—` en KPIs, sin mostrar ceros de carga.

### B. Separación del Laboratorio sin pérdida de simulación (`apps/web/components/LabWorkbench.tsx`)
- Se retiró la grilla inline de 15 tarjetas y el formulario incrustado `ListingRuleForm` de `LabWorkbench.tsx`.
- En su lugar se muestran un acceso directo en la cabecera (`Administrar productos y reglas (N) →`) y una tarjeta contextual compacta en `/laboratorio` que enlaza a `/productos`.
- Se mantienen íntegros la selección de categoría/escenario, ejecución de corridas (`POST /api/lab/runs`), inspector de línea de tiempo, enlaces al pedido generado (`/pedidos/[id]`) y reinicio por corrida o global en WireMock (`POST /api/lab/reset`).

### C. Clasificación, indicadores, filtros, chips, detalle lateral y alta existente (`apps/web/lib/product-rules.ts` y `apps/web/components/ProductsWorkspace.tsx`)
- **Lógica pura en `apps/web/lib/product-rules.ts`:**
  - `classifyRule`: conserva reglas sin variantes como `'undetermined'` (`Sin determinar`) en lugar de forzarlas a estándar o personalizadas; identifica reglas mixtas (`Con grabado` + desglose `X de Y con grabado`), estándar (`Estándar`) y reglas personalizadas con `guide: null` (`missingGuide: true`).
  - `computeRuleKpis`: calcula 4 totales independientes del filtro activo: `Reglas configuradas`, `Con personalización`, `Sin personalización` y `Sin guía` (subconjunto estricto de reglas personalizadas sin adjuntos). Cuando falla la consulta inicial sin datos cargados, las tarjetas muestran `—` y deshabilitan interacción engañosa.
  - `filterRules`, `inferActiveRuleKpi`, `filtersForRuleKpi`, `buildRuleFilterChips` y `patchForRemovedRuleChip`: búsqueda insensible a mayúsculas y acentos (`normalize('NFD')`) sobre nombre, ID, SKU y nombres de variantes; selectores combinados por `AND`; chips removibles independientes con devolución de foco teclado (`requestAnimationFrame` al chip vecino o al botón `Limpiar`); sincronización de URL (`?q=...&personalization=...&guide=...&selected=...`) vía `window.history.replaceState`.
- **Tabla compacta (`>= 1024px`) y tarjetas responsivas (`< 1024px`):** muestran Producto / ID, SKU, número de variantes, personalización (con desglose real por variante), guías (resaltando `Sin guía` en ámbar solo cuando requiere grabado y neutro en reglas estándar) y botón accesible **Ver →** (`>= 44px` de altura táctil en móvil/tableta).
- **Drawer lateral y visor de guías (`GuideAttachments.tsx`):** muestra variantes clasificadas una por una, plantilla literal con `{units}`/`{names}`/`{pieces}` y saltos de línea sin evaluar ni enviar mensajes, tipografías y adjuntos mediante `<GuideAttachments>` (fondo blanco para no invertir PNGs en modo oscuro, modal ampliado encima del drawer, cierre por `Escape` en cascada cerrando primero la guía y luego el drawer, y recarga `GET ?reload=N` con `0` POST en caso de error). Se conservan filtros, desplazamiento y foco al botón origen al cerrar.
- **Alta existente (`ListingRuleForm.tsx`):** se reutiliza íntegro dentro de un diálogo accesible activado por `+ Nueva regla` (sin cerrar por clic accidental en el fondo), manteniendo todos los campos, variantes dinámicas `Con grabado` / `Sin grabado`, carga PNG / selección de guía existente, tipografías, marcadores de plantilla, validación previa, manejo de `409` sin borrar borrador, reutilización de guía ya subida e indicación clara cuando la regla recién creada queda oculta por los filtros activos (con botón `Limpiar filtros para verla`).

---

## 2. Archivos creados y modificados

Todos los cambios productivos quedaron estrictamente dentro de `apps/web/`:
- **Creados:**
  - `apps/web/lib/product-rules.ts`
  - `apps/web/lib/product-rules.test.ts` (3 pruebas unitarias nuevas)
  - `apps/web/components/ProductsWorkspace.tsx`
  - `apps/web/app/productos/page.tsx`
  - `apps/web/app/productos/loading.tsx`
- **Modificados:**
  - `apps/web/components/AppShell.tsx` (alta controlada de enlace `Productos y reglas` solo si `labEnabled` y soporte compacto de 4 ítems en barra móvil)
  - `apps/web/components/LabWorkbench.tsx` (sustitución del bloque duplicado de reglas por enlaces contextuales hacia `/productos`)

*(Sin modificaciones en `/`, `/pedidos`, `/pedidos/[id]`, backend NestJS, contratos, Prisma/PostgreSQL, Redis, Workers, Docker ni WireMock.)*

---

## 3. Validaciones ejecutadas y resultados

### Compilación, TypeScript, Linter y Pruebas (Docker `lumaes-manager-app:0.1.0`)
- **`docker compose --env-file .env -p lumaes-manager -f compose.yaml -f infrastructure/docker/compose.simulator.yaml build api`:**
  - Exitoso (`Scope: 7 of 8 workspace projects` + `next build` en `Done`; la ruta `ƒ /productos` compiló dinámicamente sin añadir endpoints nuevos).
- **`pnpm typecheck`** (dentro de `api`):
  - Exitoso (`7 of 8 workspace projects` en `Done`, `0` errores).
- **`pnpm lint`:**
  - `eslint apps packages tests` en `0` errores.
- **`pnpm test`** (`vitest run`):
  - **9 archivos de prueba aprobados / 46 pruebas aprobadas** (`0` fallos):
    - `apps/web/lib/product-rules.test.ts` (**3 pruebas nuevas**: deduplicación/clasificación mixta/estándar/indeterminada, búsqueda sin acentos + variantes + KPIs `AND`, chips y query string).
    - `apps/web/lib/rule-validation.test.ts` (4)
    - `apps/web/lib/order-filters.test.ts` (4)
    - `apps/web/lib/dashboard.test.ts` (3)
    - `apps/web/lib/format.test.ts` (8)
    - `apps/web/lib/demo-data.test.ts` (6)
    - `apps/web/lib/lab-client.test.ts` (8)
    - `packages/database/test/foundation.test.ts` (5)
    - `tests/integration/diagnostics.test.ts` (5)

### Verificación en navegador Chrome real (CDP, `deviceScaleFactor: 1`) y criterios `AC01`–`AC12`
*(Nota de aislamiento de datos: las pruebas contra el listado real `15` reglas y el rechazo `409 Conflict` con `sim-listing-4` se ejecutaron contra la API y PostgreSQL reales en simulación; para comprobar `AC07` fallo de miniatura PNG, `AC08` alta `201` oculta por filtros y `AC11` vacío/error sin ensuciar ni reiniciar la BD del usuario, se usó intercepción controlada vía CDP `Fetch.enable` sobre `/api/lab/*`.)*
- **`AC01` (ruta, acceso autorizado y separación de `/laboratorio`):** PASS en navegador e inspección de código (`isLabAuthorizedEnv()` en servidor + `notFound()`). `/productos` carga en ambiente `development`; `/laboratorio` muestra acceso directo y retira la gestión duplicada conservando escenarios intactos.
- **`AC02` (catálogo real sin duplicados ni datos de maqueta):** PASS. `15` reglas reales únicas desde `API /api/v1/lab`.
- **`AC03` (4 KPIs y clasificación coherente):** PASS. Conteos reales `15`, `11`, `4`, `1` (`sim-listing-pendiente`), clic ajusta filtros preservando búsqueda, error muestra `—` en KPIs.
- **`AC04` (filtros combinados, chips removibles y foco):** PASS. Búsqueda insensible a acentos/variantes, combinación `AND`, `X de 15 reglas`, eliminación puntual de chip con retorno de foco a chip vecino y botón `Limpiar`.
- **`AC05` (tabla compacta y tarjetas):** PASS. Todas las columnas acordadas, desglose `3 de 4 con grabado`, `Sin guía` en ámbar solo cuando lleva grabado y `Sin guía` neutro en estándar (`sim-listing-4`, `sim-listing-6`).
- **`AC06` (drawer lateral):** PASS. Variantes, plantilla literal con `{names}` y `{pieces}`, tipografías y adjunto completo; al cerrar se conservan filtros, desplazamiento y foco en el botón origen.
- **`AC07` (visor de guías, doble `Escape` y recarga GET):** PASS. Imagen ampliada `<dialog>` sobre drawer (`filter: none` sin inversión), primer `Escape` cierra modal de guía y segundo `Escape` cierra drawer devolviendo foco; fallo HTTP 500 simulado muestra `Recargar imagen` generando `GET=1`, `POST=0`.
- **`AC08` (formulario `Nueva regla` completo):** PASS (verificado con validación real + rechazo `409` real contra `sim-listing-4` manteniendo borrador + creación `201` simulada en memoria cuando está oculta por filtro con botón `Limpiar filtros para verla` sin alterar BD real).
- **`AC09` (responsive en `1920`, `1366`, `1024`, `1023`, `820`, `390`, `320`):** PASS. `0` desbordamiento horizontal en todas las resoluciones y fronteras `1024/1023`; navegación móvil inferior de 4 ítems (`Salud`, `Pedidos`, `Productos`, `Lab`) sin recortes; primera tarjeta y botón `Ver →` (`>= 44px`) visibles en `390×844` encima de la barra móvil.
- **`AC10` (claro/oscuro, contraste y teclado):** PASS en desktop (`1920×1080`) y móvil (`390×844`), orden lógico de foco y anuncios `aria-live`.
- **`AC11` (carga, vacío real, sin coincidencias y error/reintento):** PASS. Verificados estado vacío (`0` reglas reales simuladas) y error (`—` en KPIs + recuperación real mediante `Reintentar`).
- **`AC12` (no regresión y límites):** PASS. Inicio (`/`), Pedidos pendientes (`/pedidos`) y Laboratorio (`/laboratorio`) sin regresiones ni errores inesperados en consola/red (`0` errores consola, `0` HTTP 5xx inesperados).

---

## 4. Diferencias respecto a la referencia visual

- En lugar de las `7` reglas ficticias y el formulario abreviado de `referencia.html`, `/productos` carga las `15` reglas reales de `/api/lab/listing-rules`, reutiliza íntegramente `ListingRuleForm` (`ID`, `SKU`, `Nombre`, variantes `Con grabado`/`Sin grabado`, PNG/guía existente, tipografías, plantilla con `{units}`/`{names}`/`{pieces}` y errores `409`) y reutiliza `<GuideAttachments>` para ampliación y recarga GET.
- No se incluyen botones locales de demostración (`Estados de la maqueta`), ya que `spec.md §6` los excluye del producto final; se incorpora un botón real `Actualizar` para reconsultar el catálogo contra el BFF.

---

## 5. Problemas detectados

- **Sin incidencias bloqueantes ni criterios fallidos (`AC01`–`AC12`).**
- Durante la revisión visual inicial de móvil (`390×844`), el punto de estado de la franja contextual quedaba separado arriba en pantallas angostas y la primera tarjeta quedaba parcialmente cubierta por la barra inferior; ambos detalles se corrigieron (`flex items-start` y compactación móvil en `ProductsWorkspace.tsx`) y se revalidaron en las capturas finales.

---

## 6. Limitaciones

- **Alcance de operaciones (`spec.md §4.3`, `§6`):** solo están disponibles consulta (`GET`) y alta (`POST`); no hay acciones de edición, eliminación, activación/desactivación de reglas ni edición de guías porque no existen endpoints en backend.
- **Alta en BD real vs prueba aislada:** la prueba del caso `201 Created` tras filtrar se interceptó en navegador para evitar insertar datos ficticios permanentes en el PostgreSQL del entorno, mientras que la validación y respuesta `409 Conflict` se verificaron directamente contra NestJS + PostgreSQL.

---

## 7. Recomendaciones para futuras iteraciones

1. **Rediseño visual del simulador en `/laboratorio`:** homologar los controles de ejecución y timeline de `LabWorkbench` con los tokens tipográficos y tarjetas de `.orders-scope`.
2. **Edición y archivo controlado de reglas en fases posteriores:** cuando backend soporte actualización de variantes o plantillas con versionado seguro para pedidos históricos, agregar flujo de edición desde el drawer de `/productos`.

---

## 8. Pendientes de backend

*(Sin cambios en backend durante `v04`; se mantienen vigentes los pendientes de `v01`–`v03` y los propios identificados en `spec.md §6`:)*
- Catálogo comercial real sincronizado desde Mercado Libre cuando exista integración OAuth productiva.
- Endpoints adicionales de edición/baja/desactivación de reglas y guías si negocio los requiere.
- Agregación y paginación en servidor para `listing-rules` cuando el volumen supere el listado plano actual.
- Separación de permisos de lectura productiva respecto a `isLabAuthorizedEnv()` cuando `/productos` salga de simulación.

---

## 9. Capturas reales (resolución original sin escalado)

### Vistas normales (`1920×1080`, `1366×768`, `820×1024`, `390×844`)
![Escritorio 1920x1080 normal](./capturas/01-escritorio-normal-1920x1080.png)

![Portatil 1366x768 normal](./capturas/02-portatil-normal-1366x768.png)

![Tableta 820x1024 normal](./capturas/03-tableta-normal-820x1024.png)

![Movil 390x844 normal](./capturas/04-movil-normal-390x844.png)

### Modo oscuro (`1920×1080` y `390×844`)
![Modo oscuro escritorio 1920x1080](./capturas/05-escritorio-oscuro-1920x1080.png)

![Modo oscuro movil 390x844](./capturas/06-movil-oscuro-390x844.png)

### Filtros combinados y chips (`AC04`), Drawer (`AC06`), Guía ampliada (`AC07`) y Alta existente (`AC08`)
![Filtros combinados y chips 1920x1080](./capturas/07-filtros-combinados-chips-1920x1080.png)

![Drawer detalle de regla 1920x1080](./capturas/08-drawer-detalle-1920x1080.png)

![Guia ampliada modal 1920x1080](./capturas/09-guia-ampliada-modal-1920x1080.png)

![Formulario real Nueva regla 1920x1080](./capturas/10-alta-regla-formulario-1920x1080.png)

### Estados vacío, error, separación de Laboratorio y no regresión (`AC01`, `AC11`, `AC12`)
![Estado vacio sin reglas 1920x1080](./capturas/11-estado-vacio-1920x1080.png)

![Estado error consulta 1920x1080](./capturas/12-estado-error-1920x1080.png)

![Laboratorio separado con enlace a Productos y reglas 1920x1080](./capturas/13-separacion-laboratorio-1920x1080.png)

![No regresión Inicio con enlace Productos y reglas](./capturas/14-no-regresion-inicio-1920x1080.png)

![No regresión Pedidos con enlace Productos y reglas](./capturas/15-no-regresion-pedidos-1920x1080.png)
