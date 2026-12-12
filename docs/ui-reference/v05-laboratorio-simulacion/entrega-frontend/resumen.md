# Entrega Frontend — `v05-laboratorio-simulacion` (Rediseño homologado de `/laboratorio`)

**Especificación:** [spec.md](../entrada/spec.md)  
**Referencias visuales:** [referencia.png](../entrada/referencia.png) · [referencia.html](../entrada/referencia.html)  
**Alcance implementado:** exclusivamente `apps/web/` para homologar `/laboratorio` con `.orders-scope` y el diseño LUMAES de `v01`–`v04`, organizar la pantalla en configuración de escenarios, historial plegable de corridas independientes, panel de resultados con 3 pestañas (**Resumen**, **Línea de tiempo**, **Mensajería**) y herramientas avanzadas plegables con confirmación explícita para restablecimiento, conservando intactos `/`, `/pedidos`, `/pedidos/[id]`, `/productos`, backend, PostgreSQL, Prisma, Redis, Workers, Docker y WireMock.

---

## 1. Cambios implementados

### A. Shell homologado y control de entorno (`AppShell.tsx`, `app/laboratorio/page.tsx`, `app/laboratorio/loading.tsx`)
- **Variante `"lab"` en `AppShell.tsx`:** integra `/laboratorio` en el shell visual `.orders-scope` (barra lateral agrupada con isotipo LUMAES, encabezado móvil y barra inferior móvil de 4 rutas, manteniendo `Laboratorio` activo y conmutador de tema `sistema / claro / oscuro`), sin alterar las variantes ni vistas de `/`, `/pedidos`, `/pedidos/[id]` ni `/productos`.
- **Autorización intacta (`app/laboratorio/page.tsx`):** mantiene `if (!isLabAuthorizedEnv()) notFound()` en servidor (`development` y `testing`) y carga real en paralelo de `loadLabCatalog()` y `loadLabListingRules()`.
- **Skeleton de carga (`app/laboratorio/loading.tsx`):** esqueleto homologado en `.orders-scope` con `aria-busy="true"` y distribución de dos columnas (`Configurar escenario` / `Corridas` izquierda + `Resultado` derecha).

### B. Organización operativa y lógica pura (`apps/web/lib/lab-workbench.ts` y `apps/web/components/LabWorkbench.tsx`)
- **Encabezado y contexto:** título `Laboratorio de simulación`, subtítulo `Prueba y revisa las automatizaciones sin afectar ventas reales.`, píldora `Simulación · <appEnv>`, franja de aislamiento (`Entorno aislado · Datos ficticios · Sin conexión a Mercado Libre`, origen y conteo real del catálogo: `27` escenarios) y **un único acceso contextual** a `Productos y reglas (15) →`.
- **Configuración de escenario (`AC02`, `AC03`):** conserva íntegro el catálogo real y sus 7 categorías (`todas`, `personalización`, `venta`, `conversación`, `resultado ambiguo`, `envío`, `notificación`, `fallo HTTP`). Al cambiar categoría (`resolveScenarioSelection`), conserva selección válida o elige el primer escenario válido; muestra nombre, categoría y descripción completa incluso si el `<select>` trunca texto largo; bloquea doble ejecución concurrente (`runningRef` + `isRunning`) y deshabilita acciones incompatibles durante ejecución/reset. Muestra estado explícito si el catálogo está vacío.
- **Corridas independientes de la sesión (`AC04`):** panel `<details>` con contador en cabecera, abierto inicialmente en escritorio (`>= 1024px`) y plegado inicialmente en tableta/móvil (`< 1024px` mediante `matchMedia`), con lista seleccionable resaltada mediante borde lateral y color (`aria-pressed`), conservando corridas previas sin duplicarlas ni mezclar eventos/guías entre corridas. Al ejecutar o seleccionar en pantallas estrechas hace scroll suave al resultado sin robar el foco.
- **Panel de resultados con 3 pestañas accesibles (`role="tablist"`, `ArrowLeft`/`ArrowRight`/`Home`/`End`):**
  - **Resumen (`AC05`):** consulta en segundo plano `GET /api/lab/orders/[orderId]` usando el BFF existente cuando la corrida proyectó un pedido (guardando caché por `runId`) para mostrar **Estado del pedido** real (`Pagado`, `Pendiente`, `Cancelado`, o `No generado`/`No disponible`), **Estado de contacto** real (`ContactStatusBadge` o `No evaluado`), badge exacto de **Automatización** (`Mensaje simulado`, `Estándar · sin envío`, `Sin envío / revisión`, `Envío incierto`, `Fallo simulado` o `Corrida ejecutada`, sin usar verde por defecto), enlace **Abrir pedido generado →** hacia `/pedidos/[orderId]` solo si existe `orderId`, aviso real del simulador, botón `Repetir escenario` y resumen real de mensajería/guías con botón `Ver mensajería →`.
  - **Línea de tiempo (`AC06`):** conserva la secuencia exacta original (`getPreservedTimelineSteps`), marcas temporales reales en `America/Mexico_City`, eventos repetidos (`receipt`, `message`), etapas, etiquetas no dependientes solo del color (`OK`, `Advertencia`, `Incierto`, `Error`) y detalle/payload escapado con ajuste de línea. Cambiar de pestaña no re-ejecuta corridas.
  - **Mensajería (`AC07`):** muestra banner de aislamiento (`Los envíos ocurren únicamente en WireMock`), nota de contacto/elegibilidad y aviso de envío incierto si aplica, mensajes ordenados conservando saltos de línea literalmente (`whitespace-pre-wrap`) y todas las guías PNG reales reutilizando `<GuideAttachments>` (fondo blanco sin invertir en modo oscuro, modal ampliado con cierre prioritario vía `Escape`, y recarga `GET` sin `POST` en fallo de imagen), además de fallback honesto cuando no hubo mensajes (`Sin mensaje simulado en esta corrida`) o si falló la consulta del pedido (`Reintentar detalle`).
- **Herramientas avanzadas y confirmaciones explícitas (`AC08`):** `<details id="lab-herramientas-avanzadas">` cerrado por defecto agrupando `Restablecer corrida` (deshabilitado sin selección, identifica `runId` y explica que solo retira del inspector local) y `Restablecer todo WireMock` (diferenciado como acción delicada). Ambos abren `<dialog>` modal de confirmación explícita con explicación fiel del alcance (`Los recibos registrados en PostgreSQL se conservan.`), foco inicial en **Cancelar**, y cancelación o `Escape` garantizando `0` envíos al backend.

### C. Contraste de inventario previo vs posterior (`LabWorkbench.tsx`)
| Capacidad previa (`v04`) | Ubicación y comportamiento en `v05` |
| --- | --- |
| Selectores de categoría y escenario + descripción | Panel **Configurar escenario**; añade etiqueta explícita de categoría y manejo de catálogo vacío |
| Botón `Ejecutar corrida` y `Repetir <escenario>` | `Ejecutar corrida` en configurador (con bloqueo de doble envío) y `Repetir escenario` en cabecera del resultado |
| Historial `Corridas independientes (N)` | Panel plegable **Corridas de la sesión** (abierto en escritorio, plegado `< 1024px`) con insignia de estado real por corrida |
| Botón `Abrir pedido de esta corrida →` | Botón **Abrir pedido generado →** dentro de la pestaña **Resumen** (solo si `orderId` existe) |
| Inspector secuencial de eventos (`timeline`) | Pestaña **Línea de tiempo (N)** conservando orden, duplicados, etapas, fechas CDMX y payloads completos |
| Acceso al pedido para ver mensaje y guías | Integrado directamente en pestaña **Mensajería (M)** mediante `GET /api/lab/orders/[orderId]` y `<GuideAttachments>` |
| `Reiniciar esta corrida` (`scope: 'run'`) | En **Herramientas avanzadas** (cerrada por defecto), con confirmación modal previa |
| `Restablecer todo WireMock` (`scope: 'wiremock'`) | En **Herramientas avanzadas** (cerrada por defecto), diferenciado en estilo y confirmación explícita |
| Acceso `Productos y reglas (N) →` | Único enlace contextual en cabecera derecha hacia `/productos` |

---

## 2. Archivos creados y modificados

Todos los cambios productivos quedaron estrictamente dentro de `apps/web/`:
- **Creados:**
  - `apps/web/lib/lab-workbench.ts`
  - `apps/web/lib/lab-workbench.test.ts` (3 pruebas unitarias nuevas)
  - `apps/web/app/laboratorio/loading.tsx`
- **Modificados:**
  - `apps/web/components/AppShell.tsx` (soporte para `variant="lab"` en `.orders-scope`)
  - `apps/web/app/laboratorio/page.tsx` (`variant="lab"` y prop `appEnv`)
  - `apps/web/components/LabWorkbench.tsx` (rediseño completo en zonas funcionales)

*(Sin cambios en `/`, `/pedidos`, `/pedidos/[id]`, `/productos`, backend NestJS, contratos, Prisma/PostgreSQL, Redis, Workers, Docker ni WireMock.)*

---

## 3. Validaciones ejecutadas y resultados

### Compilación, TypeScript, Linter y Pruebas (Docker `lumaes-manager-app:0.1.0`)
- **`docker compose --env-file .env -p lumaes-manager -f compose.yaml -f infrastructure/docker/compose.simulator.yaml build api`:**
  - Exitoso (`Scope: 7 of 8 workspace projects` + `next build` en `Done`; sin rutas API nuevas).
- **`pnpm typecheck`:**
  - Exitoso (`7 of 8 workspace projects` en `Done`, `0` errores).
- **`pnpm lint`:**
  - `eslint apps packages tests` en `0` errores.
- **`pnpm test` (`vitest run`):**
  - En la primera ejecución justo después de recrear los contenedores falló de manera intermitente `tests/integration/diagnostics.test.ts > procesa ok con el presupuesto previsto` (`Expected 1, Received 0` por condición de carrera al leer `attemptsMade` de BullMQ tras completar el trabajo `ok`), pasando los demás `48/49` tests. En la re-ejecución directa (`pnpm test`, sin cambios de código): **10 archivos aprobados / 49 pruebas aprobadas** (`0` fallos):
    - `apps/web/lib/lab-workbench.test.ts` (**3 pruebas nuevas**: filtrado de catálogo, preservación de eventos duplicados/fuera de orden en timeline, selección de corridas, teclado de pestañas y resúmenes).
    - `apps/web/lib/product-rules.test.ts` (3), `rule-validation.test.ts` (4), `order-filters.test.ts` (4), `dashboard.test.ts` (3), `format.test.ts` (8), `demo-data.test.ts` (6), `lab-client.test.ts` (8), `packages/database/test/foundation.test.ts` (5), `tests/integration/diagnostics.test.ts` (5).

### Verificación en navegador Chrome real (CDP, `deviceScaleFactor: 1`) y criterios `AC01`–`AC12`
*(Nota de aislamiento: se ejecutaron corridas reales contra NestJS + WireMock + PostgreSQL para `guias-mixtas`, `sin-grabado`, `event-duplicate` y `fault-429`, así como carga real del pedido generado `/pedidos/[id]` y cancelación real sin POST del diálogo de reset; únicamente se interceptaron por CDP `Fetch.enable` las respuestas simuladas de error de ejecución `POST /api/lab/runs` `503` y la confirmación de `POST /api/lab/reset` `500`/`200` para probar recuperación de UI sin reiniciar globalmente WireMock sobre el entorno del propietario.)*
- **`AC01` (shell, acceso y control de entorno):** PASS. Shell homologado, 1 único enlace contextual en cabecera hacia `/productos`, `isLabAuthorizedEnv()` intacto en servidor y sin conexión real a ML.
- **`AC02` (catálogo real):** PASS. `27` escenarios reales listados con 7 categorías, selección preservada o reajustada a opción válida al cambiar categoría y descripción completa visible.
- **`AC03` (ejecución):** PASS. `Ejecutar corrida` bloquea doble clic concurrente, consume `POST /api/lab/runs` real y conserva historial ante error simulado `503`.
- **`AC04` (corridas independientes e historial plegable):** PASS. `4` corridas independientes (`guias-mixtas`, `sin-grabado`, `event-duplicate`, `fault-429`) sin mezcla al alternar entre ellas; historial plegado por debajo de `1024px` manteniendo contador `(1)`.
- **`AC05` (Resumen):** PASS. Muestra pedido (`Pagado`), contacto (`Solicitud automática enviada`), resultado real y enlace válido hacia `/pedidos/<orderId>` verificado con navegación real.
- **`AC06` (Línea de tiempo y pestañas):** PASS. Eventos, timestamps CDMX, duplicados (`event-duplicate`) y payloads preservados sin reordenar; navegación `ArrowRight` entre pestañas funciona sin re-ejecutar corridas.
- **`AC07` (Mensajería y guías):** PASS. Texto completo con saltos de línea y 2 guías PNG reales cargadas en `guias-mixtas`, ampliación modal (`filter: none` sin inversión), `Escape` cierra guía conservando corrida/pestaña, y `sin-grabado` muestra ausencia honesta (`Sin mensaje simulado en esta corrida`).
- **`AC08` (Herramientas avanzadas y resets):** PASS. Sección cerrada por defecto; confirmación modal enfoca inicialmente en `Cancelar`; `Cancelar` y `Escape` emitieron **`0` POST**; error simulado de reset conserva corridas y confirmación simulada (`run` y `wiremock`) actualiza estado UI sin tocar el WireMock real.
- **`AC09` (responsividad `1920`, `1366`, `1024`, `1023`, `820`, `390`, `320`):** PASS. Cero scroll horizontal de página en los 7 anchos, `Ejecutar corrida` de `44px` en móvil, resultado accesible y barra inferior móvil sin tapar acciones.
- **`AC10` (temas y teclado):** PASS. Modo claro y oscuro verificados en escritorio y móvil, `aria-selected`/`aria-pressed` y foco comprobados.
- **`AC11` (estados):** PASS. Estado inicial vacío (`Sin corrida seleccionada`), carga, error de ejecución preservando corridas previas y resultado estándar sin mensajes/adjuntos verificados sin controles demostrativos de maqueta.
- **`AC12` (no regresión):** PASS. Inicio (`/`), Pedidos pendientes (`/pedidos`), Detalle (`/pedidos/[id]`) y Productos (`/productos`) intactos; `0` errores JS en consola y `0` HTTP 5xx inesperados.

---

## 4. Diferencias respecto a la referencia visual

- En lugar de las 6 pruebas y 4 eventos ficticios de `referencia.html`, `/laboratorio` muestra los `27` escenarios reales en 7 categorías, los eventos reales completos devueltos por WireMock/NestJS (incluyendo JSON diagnósticos de pedido y marcas temporales exactas) y los textos y archivos PNG reales desde `GET /api/lab/orders/[id]` y `GET /api/lab/guides/[id]`.
- Se omitieron los controles ficticios `Solo maqueta: probar estado` y textos de prototipo indicados en `spec.md §3.6`.

---

## 5. Problemas detectados

- **Condición intermitente preexistente en prueba de diagnóstico backend (`tests/integration/diagnostics.test.ts`):** en la primera ejecución inmediata tras recrear contenedores falló `procesa ok con el presupuesto previsto` (`Expected attempts 1, Received 0`), aprobando los `49/49` tests en la ejecución siguiente sin cambios de código. No corresponde al módulo frontend (`/laboratorio`).
- **Sin incidencias funcionales ni incumplimientos en `v05` (`AC01`–`AC12`).**

---

## 6. Limitaciones

- **Historial volátil de sesión (`spec.md §5`):** al recargar la página o navegar fuera y volver a `/laboratorio`, la lista `Corridas de la sesión` comienza vacía en memoria de React porque el backend actual no expone un listado persistente de corridas ejecutadas. Los pedidos proyectados en PostgreSQL permanecen consultables desde `/pedidos` y sus URLs directas.
- **Reinicio global real de WireMock no ejecutado en QA:** conforme a `spec.md §3.5` y `§7`, la confirmación final `scope: 'wiremock'` se probó con intercepción de respuesta `200`/`500` y la cancelación con `0` peticiones reales para evitar borrar las corridas del propietario.

---

## 7. Recomendaciones para futuras iteraciones

1. **Ajustar sincronía de `attempts` en pruebas BullMQ (`diagnostics.test.ts` / worker):** asegurar que la lectura de diagnóstico devuelva un conteo determinista cuando un trabajo `ok` completa inmediatamente tras el arranque.
2. **Atender pendientes menores acumulados fuera de alcance:** limpieza de wrap de UUIDs largos en Inicio (`v03`) e ícono global `icon.svg` (`v02`) en una futura iteración transversal si se autoriza.

---

## 8. Pendientes de backend

*(Sin cambios introducidos en backend durante `v05`; se mantienen vigentes los pendientes de `spec.md §5` y entregas previas:)*
- Endpoint `GET /api/v1/lab/runs` para consultar corridas históricas entre recargas y métricas del simulador.
- Reinicio selectivo real en WireMock/PostgreSQL por `runId` en backend (actualmente `scope: 'run'` limpia únicamente la vista del inspector en Next BFF).
- Endpoints productivos reales, sincronización ML, edición de reglas y persistencia de acciones de taller indicados en `v01`–`v04`.

---

## 9. Capturas reales (resolución original sin escalado)

### Vistas con corrida válida por resolución (`1920×1080`, `1366×768`, `820×1024`, `390×844`)
![Escritorio 1920x1080 normal](./capturas/01-escritorio-1920x1080.png)

![Portatil 1366x768 normal](./capturas/02-portatil-1366x768.png)

![Tableta 820x1024 historial plegado](./capturas/03-tableta-820x1024.png)

![Movil 390x844 configurar y ejecutar](./capturas/04-movil-390x844.png)

![Movil 390x844 panel de resultado](./capturas/14-movil-resultado-390x844.png)

### Modo oscuro (`1920×1080` y `390×844`)
![Modo oscuro escritorio 1920x1080](./capturas/05-oscuro-escritorio-1920x1080.png)

![Modo oscuro movil 390x844](./capturas/06-oscuro-movil-390x844.png)

### Pestañas, guías reales, historial múltiple y estados (`AC04`–`AC11`)
![Linea de tiempo real 1920x1080](./capturas/07-timeline-1920x1080.png)

![Mensajeria y guias mixtas 1920x1080](./capturas/08-mensajeria-guias-1920x1080.png)

![Guia ampliada modal 1920x1080](./capturas/09-guia-ampliada-1920x1080.png)

![Historial de multiples corridas independientes 1920x1080](./capturas/10-historial-seleccion-1920x1080.png)

![Confirmacion explicita de restablecimiento WireMock 1920x1080](./capturas/11-reset-confirmacion-1920x1080.png)

![Estado inicial sin corridas 1920x1080](./capturas/12-estado-vacio-1920x1080.png)

![Estado error al ejecutar preservando historial 1920x1080](./capturas/13-error-1920x1080.png)

### No regresión en Inicio, Pedidos pendientes y Productos (`AC12`)
![No regresión Inicio 1920x1080](./capturas/15-no-regresion-inicio-1920x1080.png)

![No regresión Pedidos 1920x1080](./capturas/16-no-regresion-pedidos-1920x1080.png)

![No regresión Productos 1920x1080](./capturas/17-no-regresion-productos-1920x1080.png)
