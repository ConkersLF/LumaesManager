# Entrega Frontend — `v02-pedidos-refinamiento` (Refinamiento responsive y chips de filtros activos)

**Especificación:** [spec.md](../entrada/spec.md)  
**Referencias visuales:** [referencia.png](../entrada/referencia.png) · [referencia.html](../entrada/referencia.html)  
**Alcance implementado:** exclusivamente `apps/web/` en la bandeja `/pedidos` (y skeleton de carga), conservando intacto el detalle unificado (`OrderDetailClient`, `GuideAttachments`), `/` y `/laboratorio`.

---

## 1. Cambios implementados

### A. Puntos de corte responsivos y tarjetas en tableta (`768px–1023px`)
- Se cambió el punto de corte entre tarjetas y tabla en `OrdersWorkspace.tsx`:
  - **Tabla de 5 columnas (`hidden lg:block`):** visible únicamente a partir de `1024px` (`lg`), usando `table-fixed` con `<colgroup>` proporcional y `overflow-wrap: anywhere` en celdas de producto/ID para garantizar `0` scroll horizontal interno en `1024×900`, `1366×768` y `1920×1080`.
  - **Tarjetas a ancho completo (`lg:hidden`):** mostradas en móvil (`< 768px`) y tableta (`768px–1023px`), eliminando la tabla con scroll horizontal detectada en `v01` a `820×1024`.
- Se enriquecieron las tarjetas (`< 1024px`) para conservar paridad total con la tabla: desglose `X grab · Y est` cuando hay mezcla, aviso de pago pendiente/no confirmado, fecha/hora compacta junto a **Despacho**, prioridad en borde izquierdo, soporte multiproducto `+N productos` sin truncamiento crítico y botón **Ver pedido →** alineado con altura táctil `44px`.
- En `AppShell.tsx` (`variant="orders"` únicamente), el sidebar conserva su anchura (`204px` en `md..lg`, `230px` en `xl+`) y las etiquetas de ruta (`Pedidos pendientes`, `Estado del sistema`, `Laboratorio`) permiten salto de línea natural (`break-words`) en lugar de `truncate`, evitando recortes a `768px–1023px`.

### B. Compactación móvil (`< 768px` y `320px`)
- Los cinco indicadores superiores ahora usan una rejilla **3 + 2** en móvil (`grid-cols-6`, primeros 3 en `col-span-2`, últimos 2 en `col-span-3`, altura mínima `60px`) y **3 + 2** simétrica en tableta (`md:grid-cols-3`, `66px`), pasando a una sola fila de 5 columnas desde `lg` (`1024px`).
- En móvil (`< md`) se ocultó el breadcrumb `Operación / Pedidos`, conservando visibles `● Simulación · development` y `Diagnóstico ▾` en la fila superior, de modo que a `390×844` en estado normal la primera tarjeta simple completa y su botón **Ver pedido →** quedan íntegramente visibles por encima de la navegación inferior.
- Se ajustó la rejilla de filtros para evitar mínimos horizontales rígidos en `320px` y soportar cadenas largas sin espacios en tarjetas y chips (`[overflow-wrap:anywhere]`).
- Se actualizó `apps/web/app/pedidos/loading.tsx` para reflejar la nueva distribución KPI `3+2` / `5`.

### C. Chips removibles de filtros activos, `Más filtros (N)` y accesibilidad
- Se extrajo la lógica pura y testeable en `apps/web/lib/order-filters.ts`:
  - `buildActiveFilterChips(filters)`: deriva chips exclusivamente del estado canónico existente (`queue`, `personalized` / `instructionStatus`, `dispatch`, `paymentStatus`, `q`), sin duplicar filtros ni mostrar chips para valores predeterminados (`Pendientes`, todos los pagos/despachos/personalizaciones, búsqueda vacía) ni parámetros de navegación (`selected`, `returnTo`, `cursor`).
  - `countSecondaryActiveFilters(filters)`: calcula el contador secundario de **Más filtros (N)** contemplando cola secundaria activa (`today` / `exceptions`) + `paymentStatus`.
  - `patchForRemovedChip(key)`: restablece únicamente el criterio correspondiente conservando los demás y sincronizando la URL.
- **Fila de chips en `OrdersWorkspace.tsx`:** aparece debajo de filtros principales/secundarios solo cuando hay criterios activos (incluyendo estado vacío y recarga con URL filtrada). Incluye `Limpiar todo` conectado al mismo `clearAllFilters()` del botón `Limpiar`.
- **Foco y teclado (`AC12`):** al pulsar un chip (`aria-label="Quitar filtro ..."`), se limpia ese criterio y `requestAnimationFrame` mueve el foco al chip vecino o al botón `Limpiar` si era el último; `Más filtros` expone `aria-expanded` y `aria-controls`.
- **Contraste WCAG AA en modo oscuro (`AC09`):** se agregó `--accent-text` (`#105b55` claro / `#7ce2d3` oscuro) y `--accent: #2cb5a1` en `styles.css` dentro de `.orders-scope`, alcanzando ratios `8.51:1`–`10.89:1` en KPI activo, chips y botones `Ver`.

---

## 2. Archivos modificados y creados

Todos los cambios productivos quedaron estrictamente dentro de `apps/web/`:
- **Creados:**
  - `apps/web/lib/order-filters.ts`
  - `apps/web/lib/order-filters.test.ts` (4 pruebas unitarias nuevas)
- **Modificados:**
  - `apps/web/app/styles.css`
  - `apps/web/components/AppShell.tsx`
  - `apps/web/components/OrdersWorkspace.tsx`
  - `apps/web/app/pedidos/loading.tsx`

---

## 3. Validaciones ejecutadas y resultados

### Compilación, TypeScript, Linter y Pruebas (Docker `lumaes-manager-app:0.1.0`)
- **`docker compose --env-file .env -p lumaes-manager -f compose.yaml -f infrastructure/docker/compose.simulator.yaml build api`** (ejecuta `pnpm --filter @lumaes/database generate && pnpm build`):
  - Exitoso (`Scope: 7 of 8 workspace projects`: `packages/config`, `packages/contracts`, `packages/database`, `packages/shared`, `apps/api`, `apps/worker` y `apps/web` `next build` en `Done`; el octavo proyecto es la raíz `lumaes-manager`, verificada con `pnpm -r list --depth -1`, la cual orquesta el script recursivo sin código propio).
- **`pnpm typecheck`** (dentro del contenedor `api`):
  - Salida final: `Scope: 7 of 8 workspace projects` — los **7** subproyectos del monorepo (`packages/config`, `packages/contracts`, `packages/database`, `packages/shared`, `apps/api`, `apps/web`, `apps/worker`) terminaron en **`Done`** con código `0`. (La raíz `lumaes-manager` no define script `typecheck` propio al usar `pnpm -r --if-present`.)
- **`pnpm lint`**:
  - `eslint apps packages tests` finalizado con **0 errores** (código `0`).
- **`pnpm test`** (`vitest run`):
  - **7 archivos de prueba aprobados / 40 pruebas aprobadas** (código `0`):
    - `apps/web/lib/order-filters.test.ts` (**4 nuevas pruebas**, aprobadas)
    - `apps/web/lib/rule-validation.test.ts` (4)
    - `apps/web/lib/format.test.ts` (8)
    - `apps/web/lib/demo-data.test.ts` (6)
    - `apps/web/lib/lab-client.test.ts` (8)
    - `packages/database/test/foundation.test.ts` (5)
    - `tests/integration/diagnostics.test.ts` (5)

### Verificación en navegador Chrome real (CDP, `deviceScaleFactor: 1`) y criterios `AC01`–`AC12`
- **`AC01` (`1920×1080` y `1366×768` sin filtros):** PASS. 5 KPIs en 1 fila (`38, 2, 30, 2, 3`), tabla de 5 columnas visible (`1872px` y `1318px` dentro del viewport), `0` scroll horizontal (`scrollW: 1905 <= 1920`, `1351 <= 1366`) y sin fila de chips vacía.
- **`AC02` (`1024×900`, `1023×900`, `820×1024`, `768×1024`):** PASS.
  - `1024×900`: tabla visible (`tableScrollW: 746 <= wrapClientW: 747`), botón `Ver →` a `970 <= 1024`, sin scroll interno ni de página.
  - `1023×900`, `820×1024` y `768×1024`: tarjetas visibles (`20`), tabla oculta, `scrollW <= innerW`, etiqueta `Pedidos pendientes` completa (`navOverflow: false`) y acción `Ver pedido →` dentro de viewport.
- **`AC03` (`390×844` normal sin filtros):** PASS. KPIs `3+2` (`top: 177, 243`, altura `60px`), tarjeta #1 termina en `y=613` con botón `Ver pedido →` en `y=596` por encima del menú inferior (`top=789`), indicador `Simulación · development` y `Diagnóstico` visibles.
- **`AC04` (`320×680`, texto largo y multiproducto):** PASS. Pedido `demo-order-f` con `+2 productos`, `3 grab · 3 est` y `Mañana 12:00` en `scrollW: 320 <= 320`; búsqueda larga continua rompe línea dentro del chip (`chipRight: 306 <= 320`) sin desbordamiento.
- **`AC05` y `AC06` (KPI + Personalización + Pago, plegado y eliminación puntual):** PASS. Plegar `Más filtros` muestra `Más filtros (1)` y 3 chips (`Por revisar ×`, `Con grabado ×`, `Pago: Confirmado ×`), manteniendo `aria-pressed="true"` en `Por revisar`; quitar `Pago` preserva `queue` y `personalization` en URL/controles.
- **`AC07` (recarga por URL y cierre de drawer):** PASS. Recarga con `?queue=needs_review&personalized=true&paymentStatus=confirmed&q=Lapicero` sincroniza 4 chips, `Más filtros (1)`, KPI activo e input; tras cargar `38` filas y hacer scroll `y=650`, abrir y cerrar drawer con `Escape` conserva `scrollY=650` y `38` filas.
- **`AC08` (estados UI en Diagnóstico y vacío):** PASS. `Carga inicial`, `Lista vacía` (chips visibles), `Error conexión` y recuperación con `Reintentar` a 20 filas verificados.
- **`AC09` (modo oscuro y contraste WCAG AA):** PASS. Ratios medidos en modo oscuro: KPI activo `8.51:1`, chip `8.51:1`, botón `Ver pedido` `10.89:1` (`>= 4.5:1`).
- **`AC10` (Urgentes, paginación, multiproducto y detalle):** PASS. `Urgentes` = `3` filas únicas; `Pendientes` = `38` cargados por cursor; drawer móvil ocupa `390×844` con `overflow: hidden` en `<html>`.
- **`AC11` (Inicio, Laboratorio y errores de red/consola):** PASS. `/` (`Sistema disponible`) y `/laboratorio` (`Reglas de personalización y guías configuradas`) sin regresiones; `0` errores JS en consola y `0` errores HTTP propios de la app (únicamente `404 /favicon.ico` preexistente del navegador y el `503 simulate=error` intencional al probar `Error conexión`).
- **`AC12` (teclado y foco):** PASS. Al quitar `Pago: Confirmado ×` el foco pasó al chip vecino (`personalization`); al quitar el último chip el foco pasó al botón `Limpiar`; `aria-expanded` y `aria-pressed` actualizan correctamente.

---

## 4. Diferencias respecto a la referencia visual

- La maqueta `referencia.html` contenía `8` pedidos estáticos de ejemplo, radios para `Ventas del día`/`Excepciones`, selector `Tema: claro/oscuro` de 2 estados y un `<dialog>` abreviado de detalle.
- La implementación en `apps/web/` conserva los `38` pedidos dinámicos reales del entorno de simulación, paginación por cursor, botones `aria-pressed` existentes para `Ventas del día`/`Excepciones` (conforme a `spec.md §3.3`), conmutador de 3 estados (`Tema: sistema / oscuro / claro`), panel **Diagnóstico ▾** real y el drawer completo de `v01` (`OrderDetailClient` + `GuideAttachments` + **Historial** + **Ensayar asignación por pieza**).

---

## 5. Problemas detectados

- **Preexistente sin impacto funcional (`404 /favicon.ico`):** el navegador solicita `/favicon.ico` al cargar cualquier ruta porque `apps/web` no define un archivo de icono en `app/` o `public/`. Se conserva de `v01` (no corresponde a esta iteración modificar iconos globales fuera de alcance).
- **Sin incidencias nuevas en `v02`:** ningún criterio `AC01`–`AC12` falló en las pruebas automatizadas ni en la inspección visual de las capturas originales 1:1.

---

## 6. Limitaciones

- **Heredada de `v01` — retorno desde ruta completa `/pedidos/[id]`:** al abrir **Vista completa ↗** y regresar con **← Volver a pedidos**, se restauran los filtros y chips mediante `?returnTo=...`, pero la bandeja reinicia en los primeros 20 pedidos y en la parte superior del listado (`spec.md §4` lo difiere explícitamente).
- **Heredada de `v01` — vista previa local por pieza:** **Ensayar asignación por pieza** permanece en memoria local del cliente y se descarta al salir.
- **Heredada de `v01` — tope de composición BFF:** la combinación `queue=urgent` o cruces con `dispatch`/`instructionStatus` recopilan hasta 20 páginas (`1,000` registros máx.) desde NestJS.

---

## 7. Recomendaciones para futuras iteraciones

1. **Retorno desde vista completa `/pedidos/[id]`:** conservar también cursor/página y posición `scrollY` en `sessionStorage` si se decide resolver en un refinamiento posterior de `Pedidos`.
2. **Favicon de aplicación:** añadir `apps/web/app/icon.svg` con el isotipo geométrico de LUMAES en la iteración de identidad global para eliminar el `404 /favicon.ico`.
3. **Siguientes módulos:** homologar **Estado del sistema** (`/`) y **Laboratorio** (`/laboratorio`) con la estética limpia y tokens de LUMAES en iteraciones dedicadas.

---

## 8. Pendientes de backend

*(Sin cambios ni nuevas dependencias de backend introducidas en `v02`; se mantienen los pendientes heredados de `v01`:)*
- Endpoints y persistencia en BD para asignación de personalización por pieza, aprobación operativa, liberación a taller y notas.
- Soporte nativo en `GET /api/v1/lab/orders` para `queue=urgent` y filtros combinados (`queue` + `dispatch` + `instructionStatus`) a gran escala.
- Endpoints productivos para reenvío/mensajería manual con comprador cuando corresponda.

---

## 9. Capturas reales (resolución original sin escalado)

### Escritorio (`1920×1080`) y Portátil (`1366×768`) — estado normal
![Escritorio 1920x1080 normal](./capturas/01-escritorio-1920x1080-normal.png)

![Portatil 1366x768 normal](./capturas/02-portatil-1366x768-normal.png)

### Tableta (`820×1024`) — normal y con filtros activos / secundarios plegados
![Tableta 820x1024 normal](./capturas/03-tableta-820x1024-normal.png)

![Tableta 820x1024 filtros activos y Mas filtros (1)](./capturas/04-tableta-820x1024-filtros-activos.png)

### Móvil (`390×844`) — normal, chips activos y drawer móvil
![Movil 390x844 normal](./capturas/05-movil-390x844-normal.png)

![Movil 390x844 chips activos](./capturas/06-movil-390x844-chips-activos.png)

![Movil 390x844 drawer no regresion](./capturas/07-movil-390x844-drawer.png)

### Modo oscuro (`1920×1080` y `390×844` con chips activos)
![Modo oscuro escritorio 1920x1080](./capturas/08-modo-oscuro-escritorio-1920x1080.png)

![Modo oscuro movil 390x844 chips](./capturas/09-modo-oscuro-movil-390x844-chips.png)

### Estado sin resultados y no regresión de `/` y `/laboratorio` (`1366×768`)
![Estado sin resultados con chip activo](./capturas/10-estado-sin-resultados-1366x768.png)

![No regresion en Inicio](./capturas/11-no-regresion-inicio.png)

![No regresion en Laboratorio](./capturas/12-no-regresion-laboratorio.png)
