# Entrega Frontend — `v01-pedidos-bandeja` (Pedidos pendientes y detalle unificado)

**Referencia de entrada:** [Lumaes_Manager_Pedidos_Referencia.png](../entrada/Lumaes_Manager_Pedidos_Referencia.png) · [Lumaes_Manager_Pedidos_Referencia.html](../entrada/Lumaes_Manager_Pedidos_Referencia.html)  
**Alcance implementado:** exclusivamente `apps/web/` en `/pedidos` y `/pedidos/[id]`.

---

## 1. Cambios implementados

### A. Shell operativo e identidad LUMAES (`AppShell` + `styles.css`)
- `apps/web/components/AppShell.tsx` incorpora `variant="orders"` para `/pedidos`, `/pedidos/loading` y `/pedidos/[id]` (manteniendo `variant="default"` intacto en `/` y `/laboratorio`).
- Aprovechamiento del ancho completo disponible en escritorio (`1920×1080` y `1366×768`) sin el contenedor centrado estrecho `max-w-7xl`.
- Logotipo geométrico de LUMAES (azul petróleo `#06404a` + naranja `#f58220`), iconos uniformes y tokens CSS en `apps/web/app/styles.css` bajo `.orders-scope` para modo claro, modo oscuro (`[data-theme='dark']` y `prefers-color-scheme: dark`) y tema sistema, asegurando contraste en etiquetas (`--tag-*-bg`, `--tag-*-ink`), contadores KPI y alertas.

### B. Encabezado y diagnóstico colapsable (`OrdersWorkspace`)
- Encabezado simplificado: breadcrumb `Operación / Pedidos`, título **Pedidos pendientes**, subtítulo `Gestiona las personalizaciones antes de su despacho.` e indicador discreto `● Simulación · development`.
- Controles de simulación UI (`Normal`, `Carga inicial`, `Lista vacía`, `Error conexión`), datos técnicos (fuente API vs proyección local, reloj de referencia, umbral en minutos) y enlace directo a `/laboratorio` agrupados dentro del botón desplegable **Diagnóstico ▾**.

### C. Cinco indicadores principales sin duplicidades
1. **Pendientes** (`summary.counts.all`, `38` en simulación) — restablece la cola principal.
2. **Sin respuesta** (`summary.counts.awaitingReply`, `2`) — `queue=awaiting_reply`.
3. **Por revisar** (`summary.counts.needsReview`, `30`) — `queue=needs_review`.
4. **Incompletos** (`summary.counts.incomplete`, `2`) — `queue=incomplete`.
5. **Urgentes** (`computeUrgentOrdersCount(summary.counts)`, `3`) — combina `overdue` (`1`) + `near_deadline` (`2`) en `queue=urgent` deduplicando por `order.id`.

### D. Barra de filtros compacta, filtros secundarios y BFF
- **Barra principal:**
  - `#buscar-pedido`: búsqueda por ID (`id`, `externalRef`, `packRef`), producto o SKU con debounce de `180 ms`, envío con `Enter` y cancelación por `AbortController`.
  - `#filtro-personalizacion`: `Todas`, `Con grabado`, `Solo estándar`, `Por solicitar`, `Instrucciones listas` y `Sin personalización`.
  - `#filtro-despacho`: `Todos los despachos`, `Vencidos (N)`, `Próximos a vencer (N)`, `En plazo` y `Sin fecha`.
  - **Más filtros:** despliega **Ventas del día**, **Excepciones** y selector **Pago** (`#filtro-pago`).
  - **Limpiar:** restablece todos los filtros activos.
- Todos los filtros se sincronizan en la URL (`?queue=...&dispatch=...&q=...&paymentStatus=...&personalized=...&selected=...`) y se conservan al cerrar el detalle o volver desde `/pedidos/[id]?returnTo=...`.
- En BFF (`apps/web/lib/lab-client.ts` y `apps/web/app/api/lab/orders/route.ts`), las colas nativas mantienen el reenvío directo por cursor; `queue=urgent` y filtros cruzados componen páginas válidas desde NestJS deduplicando por `order.id`, manteniendo `compareOrdersPriority` y paginación opaca sin alterar contratos backend.

### E. Tabla compacta adaptable y móvil
- **Escritorio/portátil (`>= md`):** columnas **Pedido / Producto** (soporte multiproducto `+N productos` e ID/SKU/importe secundario), **Piezas** (desglose `grab · est` cuando mezcla tipos), **Personalización** (etiqueta única `CompactTag` + nota discreta ante `hasUncertainSend`), **Despacho** (`formatCompactDeadline` en `America/Mexico_City`) y acción única **Ver →**.
- Prioridad visual en borde izquierdo de fila/tarjeta para vencidos (rojo), próximos a vencer o entrega incierta (naranja) e incompletos (ámbar).
- **Móvil (`< md`):** tarjetas táctiles sin desbordamiento horizontal con botón **Ver pedido →**.

### F. Panel lateral unificado y detalle completo (`OrderDetailClient`)
- Al pulsar **Ver →** se abre un panel lateral (`mode="drawer"`, hasta `940px` en escritorio y pantalla completa en móvil) bloqueando temporalmente `overflow` en `<html>` para evitar doble scrollbar y usando `focus({ preventScroll: true })` para mantener filtros, paginación y scroll al cerrar.
- Incluye navegación **← Anterior** / **Siguiente →**, enlace **Vista completa ↗** a `/pedidos/[id]`, pestañas (`Todo`, `Partidas`, `Conversación`, `Historial`), resumen/métricas, estados + `ContactStatusBadge`, alertas, partidas con regla vinculada + chips clicables de tipografía + **Ensayar asignación por pieza (vista previa local)**, conversación con saltos de línea + `GuideAttachments` (miniaturas PNG, modal ampliado y `Recargar imagen` por `GET` sin repetir `POST`) e **Historial** cronológico basado en eventos reales (`buildOrderActionHistory`).
- En el diálogo modal de guía (`GuideAttachments.tsx`), `Escape` cierra el modal sin cerrar el panel lateral debajo.

---

## 2. Archivos modificados

Todos los cambios productivos quedaron estrictamente acotados a `apps/web/`:
- `apps/web/app/styles.css`
- `apps/web/components/AppShell.tsx`
- `apps/web/components/StatusBadges.tsx`
- `apps/web/components/OrdersWorkspace.tsx`
- `apps/web/components/OrderDetailClient.tsx`
- `apps/web/components/GuideAttachments.tsx`
- `apps/web/app/pedidos/page.tsx`
- `apps/web/app/pedidos/loading.tsx`
- `apps/web/app/pedidos/[id]/page.tsx`
- `apps/web/app/api/lab/orders/route.ts`
- `apps/web/lib/contracts.ts`
- `apps/web/lib/bff-guards.ts`
- `apps/web/lib/format.ts`
- `apps/web/lib/lab-client.ts`
- `apps/web/lib/format.test.ts`
- `apps/web/lib/lab-client.test.ts`

---

## 3. Validaciones ejecutadas y resultados

- **Build Docker (`lumaes-manager-app:0.1.0` / `next build`)**: compilación exitosa sin errores tras el último ajuste.
- **`pnpm typecheck`**: `7` de `8` proyectos en `Done` (`0` errores).
- **`pnpm lint`**: `eslint apps packages tests` aprobado con `0` errores.
- **`pnpm test` (`vitest run`)**: **6 archivos / 36 pruebas aprobadas** (`rule-validation.test.ts` 4, `format.test.ts` 8, `demo-data.test.ts` 6, `lab-client.test.ts` 8, `packages/database/test/foundation.test.ts` 5, `tests/integration/diagnostics.test.ts` 5).
- **QA interactivo en navegador (`http://127.0.0.1:3000/pedidos`)**:
  - Resoluciones verificadas sin desbordamiento de viewport (`scrollWidth <= innerWidth`): `1920×1080`, `1366×768`, `820×1024` y `390×844`.
  - Validados filtros KPI (`Urgentes` = 3 únicos), búsqueda (`SIM-4`, `Destapador`, `demo-order-ship-near`), **Más filtros** (`Ventas del día`, `Excepciones`, `Pago`), paginación (`20 -> 38`), drawer unificado (asignación por pieza, conversación, guías PNG, historial, `Anterior/Siguiente`, `/pedidos/[id]` y conservación de scroll/filtros), estados UI en **Diagnóstico**, `Tema: oscuro` y no regresión en `/` y `/laboratorio`.
  - Cero errores de consola y cero respuestas HTTP `>= 400` de aplicación.

---

## 4. Diferencias respecto a la referencia visual

- **Datos dinámicos reales vs muestra estática:** la referencia mostraba `5 pedidos de ejemplo` con notas de maqueta; la implementación consume los `38` pedidos reales del ambiente de simulación paginados de 20 en 20 y calcula los indicadores dinámicamente.
- **Navegación lateral acotada a rutas existentes:** se omitieron los enlaces ilustrativos de módulos futuros (`Productos`, `Automatizaciones`, `Integración ML`, `Configuración`) manteniendo exclusivamente `Estado del sistema`, `Pedidos pendientes` y `Laboratorio`.
- **Filtros completos solicitados en requisitos:** además del buscador, select de despacho y `Limpiar` de la referencia, se agregaron `#filtro-personalizacion` y **Más filtros** (`Ventas del día`, `Excepciones`, `Pago`) para conservar todas las capacidades existentes sin duplicar KPIs.
- **Detalle en panel lateral (Drawer) vs caja inferior inline:** en lugar de insertar una tarjeta simple debajo de la tabla (`.detail` de la referencia HTML), se unificó la experiencia en un panel lateral deslizable (pantalla completa en móvil) con acceso a conversación completa, guías PNG, ensayo por pieza, historial y ruta completa `/pedidos/[id]`.
- **Controles de ambiente y tema:** se conservó un menú **Diagnóstico ▾** colapsable para los estados UI de prueba y el selector **Tema** (sistema/claro/oscuro) en la barra lateral.

---

## 5. Problemas detectados

- **Corregidos durante QA antes del cierre:**
  - *Modo oscuro en toggle manual:* `[data-theme='dark']` no activaba utilidades `dark:` de Tailwind v4 para pills neutrales (`Sin fecha`) y texto de entrega incierta; se migraron a variables CSS dedicadas en `.orders-scope`.
  - *Drawer móvil `390×844`:* inicialmente presentaba doble scrollbar (fondo + drawer), etiqueta `Con grabado` estirada al 100% y pestañas en dos líneas; se corrigió bloqueando scroll de `<html>` mientras el drawer está abierto, añadiendo `items-start` y ajuste `whitespace-nowrap`.
- **Detectado vigente para mejora futura:**
  - *Tableta estrecha (`820×1024`, ver `./capturas/08-tableta-820x1024.png`):* el sidebar fijo de `204px` deja ~`560px` útiles para la tabla y activa scroll horizontal dentro del contenedor `.overflow-x-auto` para alcanzar las columnas derechas (`Despacho` y `Acción`).

---

## 6. Limitaciones

- **Asignación por pieza no persistente:** **Ensayar asignación por pieza** funciona únicamente como vista previa local en memoria y se descarta al salir.
- **Tope de composición BFF:** la combinación `queue=urgent` o filtros cruzados recopila hasta 20 páginas (`1,000` registros máx.) desde NestJS; por encima de ese volumen requerirá soporte nativo en API.
- **Retorno desde ruta completa `/pedidos/[id]`:** al volver por enlace desde la vista completa se preservan los filtros mediante `?returnTo=...`, pero la lista recarga la primera página de 20 elementos desde arriba (a diferencia del drawer, que preserva exactamente paginación y scroll).

---

## 7. Recomendaciones para futuras iteraciones

1. **Tableta (`768px–1023px`):** activar las tarjetas compactas hasta `lg` (`1024px`) o hacer colapsable el sidebar por debajo de `lg` para eliminar el scroll interno en tabla a `820px`.
2. **Chips de filtros activos:** mostrar etiquetas removibles sobre la tabla cuando `Más filtros` esté colapsado (p. ej. `Pago: pendiente ×`, `Excepciones ×`).
3. **Homologación visual de pestañas restantes:** llevar la identidad visual actualizada de LUMAES (`AppShell` ancho completo y tokens `.orders-scope`) a `/` y `/laboratorio` en sus respectivas iteraciones dedicadas.

---

## 8. Pendientes de backend

- **Persistencia de personalización y acciones de taller:** endpoints y modelo en BD para guardar asignación por pieza, aprobar instrucciones, liberar a taller y registrar notas operativas.
- **Cola `urgent` y filtros combinados nativos en `GET /api/v1/lab/orders`:** soportar en NestJS/PostgreSQL la combinación `overdue` + `near_deadline` y cruce `queue` + `dispatch` + `instructionStatus` con paginación por cursor nativo.
- **Acciones reales de mensajería:** endpoint autorizado para reenvío manual o respuesta controlada cuando exista confirmación/conciliación operativa.

---

## 9. Capturas visuales reales de `v01-pedidos-bandeja`

### Escritorio `1920×1080`
![Bandeja Pedidos pendientes 1920x1080](./capturas/01-bandeja-escritorio-1920x1080.png)

![Filtro Por revisar activo 1920x1080](./capturas/02-filtro-por-revisar-1920x1080.png)

![Drawer detalle unificado 1920x1080](./capturas/03-drawer-detalle-unificado-1920x1080.png)

![Drawer pedido multiproducto](./capturas/04-drawer-multiproducto-1920x1080.png)

![Ensayo local de asignacion por pieza](./capturas/05-drawer-asignacion-por-pieza-1920x1080.png)

### Modo oscuro (`1920×1080`)
![Pedidos pendientes modo oscuro 1920x1080](./capturas/06-modo-oscuro-1920x1080.png)

### Portátil (`1366×768`) y Tableta (`820×1024`)
![Portatil 1366x768](./capturas/07-portatil-1366x768.png)

![Tableta 820x1024](./capturas/08-tableta-820x1024.png)

### Móvil (`390×844`) y no regresión (`/laboratorio`)
![Movil bandeja en tarjetas 390x844](./capturas/09-movil-bandeja-390x844.png)

![Movil drawer a pantalla completa 390x844](./capturas/10-movil-drawer-390x844.png)

![No regresion en Laboratorio](./capturas/11-no-regresion-laboratorio.png)
