# v02 · Pedidos — refinamiento de bandeja

**Iteración:** `v02-pedidos-refinamiento`  
**Base:** `v01-pedidos-bandeja/entrega-frontend/resumen.md`, README y capturas 01, 08 y 09 del ZIP de v01.  
**Alcance aprobado:** pulir responsividad de la bandeja y visibilidad de filtros activos, sin rediseñar el detalle ni otros módulos.  
**Responsable de implementación:** Antigravity, exclusivamente `apps/web/`.

## 1. Diagnóstico y delta respecto a v01

| Evidencia de v01 | Cambio v02 | Prioridad |
|---|---|---|
| Captura 08 (820×1024): sidebar de 204 px, tabla con scroll interno; despacho y acción no visibles inicialmente | Reutilizar tarjetas de pedidos hasta 1023 px; conservar sidebar y permitir que la etiqueta activa se lea sin recorte dentro de la variante de pedidos | Alta |
| Captura 09 (390×844): KPI Pendientes ocupa fila completa; los otros cuatro ocupan dos filas; primer pedido empieza alrededor de y=727 | KPIs compactos en dos filas (3+2), encabezado y márgenes reducidos | Alta |
| Resumen v01, §7: filtros secundarios activos quedan poco visibles al plegarlos | Chips removibles y contador de filtros secundarios, derivados del estado existente | Alta |
| Escritorio v01 ya ofrece tabla compacta y detalle unificado | Conservar estructura, comportamiento y apariencia; añadir chips únicamente cuando correspondan | Alta |

Las capturas desktop de v01 fueron exportadas a 1024×576 aunque sus nombres indican otros viewports. No se extraen mediciones exactas de esos archivos. La referencia v02 es una maqueta autónoma: contiene ocho registros ficticios y sus propios recuentos; **no** reproduce el conjunto dinámico de 38 registros de v01 ni sus contratos.

## 2. Requisitos visuales y responsive

- Mantener `AppShell variant="orders"`, identidad LUMAES, tokens `.orders-scope`, temas claro/oscuro/sistema y rutas existentes. No introducir nuevos módulos, librerías ni estilos globales que alteren Inicio o Laboratorio.
- A partir de **1024 px inclusive**, conservar tabla v01 con las cinco columnas Pedido/Producto, Piezas, Personalización, Despacho y Acción; a anchos intermedios permitir que los filtros se distribuyan en varias filas. No recortar acciones ni estados.
- De **768 a 1023 px** inclusive: mostrar la variante de tarjetas ya existente, no una tabla desplazable. Conservar sidebar y navegación; si es necesario, permitir salto de línea del nombre de la ruta activa únicamente en la variante de pedidos. No colapsar ni reorganizar el menú global. La tarjeta usa todo el ancho disponible; nombre y referencia/SKU, productos adicionales y cantidad/importe arriba; personalización y despacho (fecha/hora si existe) y botón Ver pedido debajo. Mantener borde de prioridad y desglose de piezas personalizadas/estándar, indicadores de excepción/incertidumbre y soporte multiproducto de v01. Permitir ajuste de línea para textos largos. No usar truncado para datos críticos.
- Por debajo de **768 px**, conservar navegación móvil existente, tarjetas y detalle a pantalla completa. El encabezado puede omitir breadcrumb redundante solo en móvil; conservar aviso de simulación y acceso a Diagnóstico. Cinco KPIs en dos filas: tres en la primera y dos en la segunda. Cada tarjeta aproximadamente 60–66 px de alto, sin sacrificar etiquetas ni legibilidad. A 390×844, con estado normal, sin filtros desplegados ni chips y primer pedido simple, debe verse una tarjeta completa y su acción antes de la navegación inferior. No se exige este resultado con zoom, textos extensos o filtros expandidos: permitir desplazamiento vertical natural.
- Mantener búsqueda a ancho completo en móvil; personalización y despacho en una fila de dos columnas si caben, Más filtros y Limpiar en otra. Los controles deben permitir ampliación de texto y acceso táctil; objetivo de 44 px para acciones principales y eliminación de chips en móvil. No ocultar el tema ni el acceso a Diagnóstico. Reservar espacio para el menú inferior para que no tape filas o botones.
- Referencia de color: mantener tokens actuales, no imponer colores nuevos. Color nunca será la única forma de indicar prioridad, estado o filtro activo.

## 3. Filtros activos: comportamiento

1. Añadir una fila bajo los filtros principales (y secundarios cuando estén abiertos), antes del recuento/listado. Solo aparece cuando hay filtros efectivos no predeterminados. Ejemplos: `Por revisar ×`, `Con grabado ×`, `Pago: Pendiente ×`, `Despacho: Vencidos ×`, `Búsqueda: SIM-1 ×`.
2. Derivar chips del estado canónico ya utilizado en `OrdersWorkspace` y la URL: `queue`, `dispatch`, `q`, `paymentStatus`, `personalized` y otros filtros efectivos existentes si aplica. No introducir nuevos parámetros ni mantener un segundo estado independiente. Usar las etiquetas de los controles reales y sus valores admitidos; los valores del HTML son ilustrativos.
3. No generar chip para cola predeterminada Pendientes, Todos los pagos, Todas las personalizaciones, Todos los despachos, búsqueda vacía ni parámetros de navegación (`selected`, `returnTo`, cursor, etc.). Mostrar un solo chip para la cola activa aunque se seleccione mediante KPI o Más filtros. Ventas del día y Excepciones deben seguir la semántica real de v01; no convertirlas en filtros independientes si hoy comparten `queue`.
4. Pulsar el chip elimina exclusivamente ese criterio, restablece su control y sincroniza la URL preservando los demás. Reutilizar el mecanismo actual de cambio de filtros (incluidos debounce, cancelación, orden y reinicio de paginación cuando cambian los criterios). No modificar los algoritmos BFF ni sus límites. Mantener foco útil en chip vecino o Limpiar cuando desaparezca el último chip.
5. `Limpiar todo` y el botón existente `Limpiar` deben invocar la misma operación de reset. No duplicar lógica. La fila de chips desaparece al limpiar. Los chips se ajustan a varias líneas, sin scroll horizontal de página; el texto de búsqueda largo se adapta.
6. Mostrar `Más filtros (N)` cuando exista al menos un criterio activo de su sección, contando criterios únicos (no número de resultados). Al plegar, no perder selecciones. El KPI correspondiente debe conservar su estado activo. En recarga, navegación y retorno, chips, controles y URL deben seguir sincronizados. No introducir una URL que sobrescriba parámetros ajenos a filtros.
7. Cuando no haya resultados, conservar filtros activos, estado vacío y acción de limpieza. Durante carga o error, mantener el comportamiento de v01 y permitir limpiar cuando sea viable. No cambiar los recuentos dinámicos de los cinco KPIs ni el deduplicado de Urgentes.

## 4. Funcionalidad que permanece intacta

- Panel lateral unificado, navegación Anterior/Siguiente, vista completa, tabs, conversación, historial, guías, ensayo de asignación por pieza y comportamiento de Escape, focus y scroll. El HTML solo muestra un detalle abreviado para demostrar que la acción sigue disponible; **no sustituir** `OrderDetailClient` ni `GuideAttachments`.
- Mantener acceso al detalle desde tabla y tarjetas, conservación de filtros, paginación y desplazamiento al cerrar drawer, navegación por prioridad, paginación existente, búsqueda, estados de carga/error/diagnóstico y todos los escenarios de simulación.
- Mantener selector de tema con sus tres opciones. La maqueta alterna claro/oscuro para mostrar contraste y no sustituye la implementación del tema sistema.
- Conservar la semántica real de KPIs y campos de pedido. No usar datos de maqueta en la aplicación.
- Mantener `/` y `/laboratorio` sin cambios visuales o funcionales; no rediseñar `/pedidos/[id]` en esta versión. La pérdida de página al regresar desde vista completa documentada en v01 se difiere explícitamente, no se exige solucionarla aquí.

## 5. Restricciones y pendientes de backend

- Inspeccionar primero `OrdersWorkspace.tsx`, `styles.css` y `AppShell.tsx` (si hace falta un ajuste localizado de etiqueta), y reutilizar componentes existentes. Modificar solo los archivos de frontend necesarios y sus pruebas. No modificar código productivo fuera de `apps/web/`.
- No alterar `apps/api`, `packages/contracts`, Prisma/PostgreSQL, Redis, Workers, Docker, WireMock, credenciales, OAuth ni comunicación real con Mercado Libre. No modificar el BFF para resolver esta iteración de presentación. No modificar rutas compartidas fuera de alcance ni sobrescribir carpetas `entrada/` o `entrega-frontend/` anteriores.
- **Pendiente de backend (heredado de v01):** persistencia de asignación por pieza, aprobación/liberación a taller y notas; filtros cruzados y cola `urgent` nativos con paginación por cursor sin el tope de composición de 1,000 registros; acciones reales de mensajería. No implementar ni simular como persistentes estas capacidades.
- **Pendiente frontend futuro:** retorno desde detalle de página completa con restauración de paginación y scroll. No es regresión nueva si permanece como en v01.

## 6. Criterios de aceptación verificables

| ID | Prueba | Resultado exigido |
|---|---|---|
| AC01 | 1920×1080 y 1366×768, sin filtros | Cinco KPIs y tabla de v01, cinco columnas y acción visibles; sin fila de chips vacía |
| AC02 | 820×1024, 768×1024, 1023×900 y 1024×900 | Tarjetas hasta 1023; tabla desde 1024; despacho y acción visibles sin scroll horizontal interno o de página; etiqueta de navegación legible |
| AC03 | 390×844, estado normal sin filtros | KPIs 3+2; primera tarjeta simple completa con acción antes del menú inferior; aviso de simulación y Diagnóstico accesibles |
| AC04 | 320 px, textos largos y pedido multiproducto | Sin desbordamiento de página; datos prioritarios y acciones legibles; se permite scroll vertical |
| AC05 | KPI + filtro de personalización + Pago; plegar Más filtros | Chips correctos y contador secundario; resultados coherentes con v01 |
| AC06 | Quitar solo Pago, quitar cola, limpiar todo | Se actualizan controles, resultados y URL; no se pierden otros criterios ni hay chips duplicados |
| AC07 | Recargar con URL de filtros combinados; abrir/cerrar drawer | Los filtros y chips coinciden; cierre del drawer conserva scroll y paginación como v01 |
| AC08 | Estado vacío, carga inicial y error conexión | No se pierden estados UI ni acceso a diagnóstico; chips activos visibles cuando corresponda |
| AC09 | Modo oscuro y sistema, escritorio/tableta/móvil | Contraste legible en chips, foco, etiquetas y estados; objetivo WCAG AA para texto normal (4.5:1), no depender solo de color |
| AC10 | Urgentes, multiproducto, paginación y detalle | Sin cambios de recuentos o reglas; en conjunto demo v01 no modificado Urgentes = 3 únicos y total = 38; acceso a todos los registros disponibles |
| AC11 | Inicio, Laboratorio y vista completa | Sin regresiones; no nuevas rutas, acciones reales, llamadas ajenas al entorno de simulación ni cambios de backend |
| AC12 | Teclado y foco | Controles y chips accesibles por teclado; botones con nombres comprensibles, `aria-expanded` en Más filtros y estado seleccionado accesible |

Ejecutar scripts disponibles de typecheck, lint, pruebas y build. Informar comando, salida final/estado de todos los proyectos (v01 reportó 7/8 Done, no asumir que el octavo pasó), pruebas añadidas y cualquier bloqueo. No declarar éxito de comprobaciones que no se ejecutaron. Comparar capturas reales con la referencia; verificar `scrollWidth <= innerWidth` y además ausencia de scroll interno para acceder a despacho/acción. No cambiar Docker ni infraestructura para pasar pruebas.

## 7. Entrega obligatoria de Antigravity

Aplicar el protocolo del `README.md` existente. Crear exclusivamente la nueva `v02-pedidos-refinamiento/entrega-frontend/` con `resumen.md` y `capturas/`, sin tocar v01. Documentar cambios, archivos, validaciones, diferencias con maqueta, problemas, limitaciones, recomendaciones y pendientes de backend. Capturas reales en resolución original sin escalado:

- Escritorio 1920×1080 normal; portátil 1366×768 normal.
- Tableta 820×1024 normal y con filtros activos y secundarios plegados.
- Móvil 390×844 normal y con chips activos; drawer móvil para no regresión.
- Modo oscuro (escritorio y preferentemente tableta/móvil con chips).
- Caso sin resultados y no regresión de `/` y `/laboratorio`.

Crear `docs/ui-reference/intercambio/v02-pedidos-refinamiento-entrega.zip` con `README.md`, `v02-pedidos-refinamiento/entrada/` y `v02-pedidos-refinamiento/entrega-frontend/` exactamente como establece el README. Usar rutas relativas a capturas en resumen. Actualizar índice del README conforme al protocolo, sin cambiar reglas. Excluir secretos, .env, tokens, datos privados, BD y código ajeno a las referencias. Informar ruta absoluta del ZIP.

## 8. Uso de las referencias

`spec.md` prevalece sobre la maqueta cuando hay diferencias. `referencia.html` es autónomo, se abre directamente en navegador y demuestra filtros, chips, responsive y tema; no es código productivo. `referencia.png` es una composición de capturas renderizadas de ese HTML a sus viewports indicados (escritorio, tableta y móvil), no una captura del proyecto real. Las cifras/fechas de ejemplo y el detalle abreviado no deben sustituir las funcionalidades existentes. Adaptar a los componentes de v01, no copiar literalmente el HTML.
