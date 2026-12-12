# v03-inicio-dashboard — Estado del sistema / Inicio operativo

**Estado:** propuesta de diseño aprobada para implementación frontend.  
**Módulo:** Inicio (`/`).  
**Base:** `v02-pedidos-refinamiento` (entrega frontend), con las capacidades de navegación y datos documentadas en v01.  
**Prioridad de artefactos:** este `spec.md` > `referencia.html` > `referencia.png`. El HTML es una maqueta autónoma; el PNG se obtiene renderizando esa misma maqueta. No son código productivo.

## 1. Objetivo y evidencia de partida

Convertir Inicio en un resumen de operación, que permita identificar en pocos segundos qué pedidos necesitan atención, si el backend está disponible y si el sistema trabaja en simulación. Homologar la apariencia con la bandeja de v02, sin volver a diseñar dicha bandeja.

Evidencia: `v02-pedidos-refinamiento/entrega-frontend/capturas/11-no-regresion-inicio.png` muestra la vista anterior con encabezado Lumaes Manager, tarjeta técnica (backend, ambiente y versión), dos tarjetas de acceso a Pedidos/Laboratorio y un shell estrecho. `02-portatil-1366x768-normal.png` muestra la nueva estética operativa de Pedidos, con logotipo, navegación agrupada, fondo neutro, tarjetas y ancho flexible. El `resumen.md` de v02 documenta 38 pedidos demo, 2 sin respuesta, 30 por revisar, 2 incompletos y 3 urgentes; son cifras de la entrega, no constantes para el frontend. El resumen v01 identifica las colas, los helpers de urgencia y el BFF existentes. La fecha ilustrativa 28 nov 2026 a las 06:00 y umbral 120 min proceden de la referencia temporal de la simulación anterior; no son la fecha de hoy ni una medición de disponibilidad real.

## 2. Alcance y límites

- Rediseñar únicamente `/` y sus estados de carga/error, incluyendo componentes propios de Inicio dentro de `apps/web/`. Inspeccionar primero las dependencias y contratos existentes.
- Reutilizar tokens, componentes, utilidades de formato, resumen y navegación de v01/v02 cuando sea posible. No duplicar el algoritmo de urgencias, ni crear una segunda fuente de verdad de pedidos. No copiar HTML ni valores de demostración al frontend real.
- Puede añadirse una variante de shell o reutilizar la variante operativa existente exclusivamente para `/`, sin alterar el aspecto/comportamiento de `/pedidos`, `/pedidos/[id]`, `/laboratorio` u otras rutas. Mantener exactamente las rutas existentes y los nombres de navegación actuales. «Inicio» es el nombre conceptual; conservar «Estado del sistema» en escritorio si así se denomina en el shell existente. No crear secciones futuras.
- No modificar backend, `apps/api`, `packages/contracts`, Prisma/PostgreSQL, Redis, Worker, Docker, WireMock, credenciales, OAuth, tópicos ni reglas de negocio. No cambiar endpoints ni BFF existentes para satisfacer nuevos datos; únicamente consumir los recursos disponibles. No efectuar operaciones reales de Mercado Libre. No tocar entregas previas.
- No cambiar el detalle/drawer de pedidos, la persistencia, la paginación, los chips, filtros ni la lógica de la bandeja. No incluir gráficas de ventas, publicidad, inventario, facturación, configuraciones de automatización ni botones para enviar mensajes. No hacer un rediseño global del tema ni incorporar favicon en esta versión.

## 3. Diseño y comportamiento

### 3.1 Shell y encabezado

Usar identidad v02: isotipo LUMAES, azul petróleo y acento naranja, fondo neutro, tarjetas blancas, bordes discretos y etiquetas compactas. Mantener tokens oscuros y selector de tres estados (sistema/claro/oscuro). El encabezado de página será **Estado del sistema** con subtítulo «Resumen operativo de tus pedidos personalizados». Breadcrumb discreto en escritorio; ocultarlo en móvil. No duplicar la barra de simulación original si su contenido se representa en el nuevo encabezado y estado de operación; mantener visibles todas las advertencias de seguridad equivalentes. El shell mostrará solo rutas existentes. Adaptar el ancho para que las tarjetas sean legibles y aprovechar la pantalla.

### 3.2 Estado de operación

Franja compacta con tres datos: ambiente/modo (visible arriba, no repetir innecesariamente), disponibilidad del backend y estado conocido de conexión Mercado Libre. En el entorno de simulación mostrar claramente «Simulación · development», «Backend: Conectado» solo si el chequeo existente lo confirma, y «Mercado Libre: No conectado · simulación» si es el modo confirmado. Advertencia visible «Sin envíos de mensajes ni cambios en producción» únicamente cuando el modo/configuración existente lo garantice. Si no hay dato de conectividad real, usar «No verificado» en vez de afirmar conexión/desconexión. No inferir salud de PostgreSQL, Redis, worker o ML a partir de un HTTP exitoso del backend. Si el resumen de pedidos falla y health sigue disponible, distinguir ambos estados. Conservar disponibilidad, versión y ambiente del Inicio actual; mostrar versión y detalles en diagnóstico. No añadir un chequeo OAuth ni inferir aprobación en DevCenter.

### 3.3 Cuatro indicadores de pedidos, con navegación directa

| Tarjeta | Fuente de datos existente (v01/v02) | Destino esperado |
|---|---|---|
| Pendientes | `summary.counts.all` | `/pedidos` (cola principal, sin filtros) |
| Sin respuesta | `summary.counts.awaitingReply` | `/pedidos?queue=awaiting_reply` |
| Por revisar | `summary.counts.needsReview` | `/pedidos?queue=needs_review` |
| Urgentes | helper/cálculo existente `computeUrgentOrdersCount(summary.counts)` y composición v02 | `/pedidos?queue=urgent` |

Los nombres de utilidades y contratos se basan en los resúmenes: comprobar las firmas reales y reutilizar el mecanismo efectivo. La cuenta de urgentes debe respetar deduplicación por `order.id`, prioridad y limitaciones actuales. El desglose vencidos/próximos se puede mostrar solo si ambas cifras son verificadas y consistentes con la semántica existente; de otro modo omitir la línea de desglose sin fabricar datos. No sumar las cuatro tarjetas: sus conjuntos se pueden solapar. No presentar el número de pendientes como ventas totales. No agregar quinta tarjeta Incompletos; su filtro permanece disponible en Pedidos. Las tarjetas son enlaces de acceso, no filtros locales ni nuevos módulos. Usar navegación real de la app, sin diálogos de la maqueta. El cambio de filtros no afectará el dashboard. No duplicar peticiones por tarjeta; compartir el resumen y la lógica actual si es viable. No usar los números 38/2/30/3 codificados como datos en la implementación.

### 3.4 Atención prioritaria

Una lista resumida con máximo **5 pedidos urgentes únicos**; no es una segunda bandeja de gestión. Usar el recurso frontend/BFF de urgentes ya disponible en v02; verificar cómo limitar/paginar sin cambiar el contrato. Prioridad: reutilizar `compareOrdersPriority` o su equivalente vigente, deduplicar por identificador y conservar los criterios del módulo Pedidos (no recalcular con la hora del dispositivo en simulación). Los vencidos preceden a los próximos a vencer; si no hay urgentes, no rellenar con pedidos normales.

Cada fila/tarjeta: nombre del producto, cantidad de piezas y referencia, soporte multiproducto mediante `+N productos` o componente existente, estado principal de personalización, etiqueta de despacho (Vencido / Próximo a vencer), fecha/hora formateada con las utilidades y zona de la aplicación y una sola acción **Ver →**. Texto largo debe envolver, no ocultar identidad ni fecha. Rojo para vencido, ámbar/naranja para próximo; comunicar estado con texto además del color. Evitar columnas extra, botones de edición o acciones reales.

«Ver urgentes →» abre `/pedidos?queue=urgent`. «Ver» de cada fila debe reutilizar la selección por URL de v02. El destino propuesto es `/pedidos?queue=urgent&selected=<order.id codificado>`; validar en el código y navegador que efectivamente abre el drawer y el identificador correcto. Si esta combinación no admite apertura directa para el registro (por ejemplo no cargado), usar el enlace de detalle completo ya existente `/pedidos/[id]` con el formato de `returnTo` que acepta v02; no modificar Pedidos para forzarlo. No usar IDs estáticos. Documentar la ruta elegida y su prueba. Si no existe opción compatible, dejar un enlace a urgentes y documentar la limitación, no presentar un botón falso.

Si el total es mayor a cinco, indicar «Mostrando X de Y urgentes» solo cuando Y sea conocido y confiable; si el BFF no garantiza un total exhaustivo, indicar «Mostrando X pedidos urgentes · Vista resumida» y registrar la limitación. No mostrar ceros ni «sin urgencias» cuando una consulta falla. La referencia HTML contiene tres filas ilustrativas coincidentes con la entrega v02 y un diálogo que solo explica la ruta prevista, no ejecuta navegación real.

### 3.5 Accesos rápidos

Dos accesos únicamente: **Pedidos pendientes** (`/pedidos`) y **Laboratorio** (`/laboratorio`). El segundo se distingue como herramienta de desarrollo, sin restablecer WireMock ni ejecutar simulaciones automáticamente. Conservar políticas de visibilidad del entorno existentes; no habilitar el laboratorio en producción mediante este rediseño. No agregar rutas de Productos, Automatizaciones, Facturación o Integración ML.

### 3.6 Diagnóstico del sistema

Bloque expandible, cerrado por defecto, debajo del contenido operativo. Mostrar backend, ambiente, versión, zona horaria, reloj de referencia de simulación y umbral de urgencia solo cuando sean datos existentes verificables. Mantener las fuentes actuales; si algún dato no está disponible, indicar «No disponible» u omitirlo. No mostrar identificadores de credenciales, tokens, secretos ni URL internas sensibles. Los controles de prueba incluidos en el HTML solo permiten inspeccionar estados de la maqueta: no son requisitos de nuevos controles en producción. Utilizar un disclosure accesible con estado expandido, teclado y foco visible. Mantener las herramientas existentes de simulación en su lugar; no moverlas desde Pedidos ni Laboratorio.

## 4. Estados y recuperación

- **Normal:** estado de operación, indicadores dinámicos, lista prioritaria, accesos rápidos y diagnóstico cerrado. Mostrar explícitamente la fuente de simulación y su referencia temporal si existe. No etiquetarla como «última sincronización con ML».
- **Carga:** placeholders/skeleton o texto de carga, dimensiones estables y `aria-busy`; no representar valores aún no recibidos como cero. Mantener accesos a rutas existentes disponibles.
- **Vacío confirmado:** 0 en indicadores solo cuando lo confirma el resumen; «No hay pedidos urgentes» solo cuando la consulta de urgentes responde con cero. Si hay pedidos no urgentes, sus indicadores mantienen sus valores reales.
- **Error parcial:** si falla la lista pero hay resumen válido, conservar sus cifras verificadas e indicar error en la lista con reintento. Si falla el resumen, mostrar «—» o no disponible en las tarjetas afectadas, sin inferir ausencia de pedidos; si health responde, mantener backend conectado.
- **Backend no disponible:** advertencia clara, valores no verificados y reintento por el mecanismo de consulta existente. El control reintenta lectura, nunca dispara mensajes, simula ventas ni cambia producción. No sustituir errores por fixtures sin identificar. Si la proyección local es un fallback ya existente, conservar el indicador de procedencia y documentar cuándo se activa.

## 5. Responsividad y accesibilidad

- 1920×1080 y 1366×768: cuatro KPIs en una fila; atención prioritaria y accesos rápidos en dos columnas, diagnóstico debajo. Ancho flexible, sin contenedor excesivamente estrecho.
- 820×1024 / 768 px: dos KPIs por fila, paneles apilados, navegación legible y acciones visibles; lista con distribución adaptada sin desplazamiento horizontal.
- 390×844 y 320 px: encabezado compacto, 2×2 KPIs, lista prioritaria antes de accesos y diagnóstico. En estado normal a 390×844 debe verse el primer pedido prioritario completo (incluida acción) sin que el menú inferior lo tape; si no hay pedidos, mensaje vacío legible. Mantener navegación móvil y selector de tema existentes. No limitar la altura del contenido ni esconder datos críticos para cumplir densidad. Objetivo táctil mínimo 44 px para acciones principales en móvil.
- Tema claro/oscuro/sistema coherentes con v02. Contraste WCAG AA (4.5:1 para texto normal; 3:1 para indicadores no textuales y texto grande cuando corresponda), foco visible y navegación por teclado. Enlaces con texto descriptivo, no color como único indicador. No introducir overflow horizontal de documento o lista.

## 6. Pendiente de backend (no implementar en v03)

| Necesidad futura | Tratamiento |
|---|---|
| Estado real de OAuth/ML, última sincronización, automatización activa, última notificación y salud individual del worker/Redis/BD | Pendiente de backend salvo datos ya expuestos de forma verificable. No presentar como estados reales ni inventar timestamps. |
| Métricas reales de ventas históricas, mensajes enviados, errores de operación, facturación | Pendiente de backend / iteración futura. No incluir en v03. |
| Asignación persistente por pieza, aprobación, liberación al taller, notas y mensajería real | Pendiente de backend heredado de v01/v02. |
| Urgentes y filtros cruzados exhaustivos en grandes volúmenes | Pendiente de backend heredado: el BFF compone hasta 1,000 registros según resumen v02. Reutilizarlo sin ampliarlo; no prometer exactitud global fuera del alcance soportado. |

Si los datos necesarios para un bloque no se pueden obtener sin modificar contratos/API/BD, documentar «pendiente de backend» en la entrega y mostrar estado no disponible o degradar de manera transparente. No desbloquear la restricción de solo `apps/web/`.

## 7. Criterios de aceptación verificables

| ID | Criterio |
|---|---|
| AC01 | `/` presenta la identidad de v02, un encabezado claro, franja de operación, exactamente cuatro KPIs, lista prioritaria, dos accesos y diagnóstico plegado. Sin scroll horizontal a 1920 y 1366. |
| AC02 | Modo simulación explícito y sin afirmaciones de conexión real; backend y fuente de resumen diferenciados. Valores reales del recurso existente, sin constantes de la maqueta. Verificar contra los datos actuales de `/pedidos`. |
| AC03 | Cada KPI navega a la cola especificada. Comprobar URL, chip/selección y lista de destino con los mecanismos v02; Pendientes abre sin filtros. |
| AC04 | Prioridad máximo 5, IDs únicos, orden vigente, producto/cantidad/estado/fecha visibles, casos largos y multiproducto. Si existen más de 5, acceso a todos los urgentes y conteo no engañoso. |
| AC05 | «Ver» abre el pedido correcto mediante selección URL existente o ruta de detalle soportada; comprobar retorno y no modificar lógica de v02. «Ver urgentes» y accesos rápidos llegan a rutas reales. |
| AC06 | Tableta 820×1024 y 768 px: KPIs 2×2, paneles apilados, sin recorte de nav ni desbordamiento. |
| AC07 | Móvil 390×844: primer pedido completo y acción visible por encima de navegación inferior en normal; 320 px: no scroll horizontal ni texto inaccesible. |
| AC08 | Diagnóstico cerrado inicialmente, expandible por teclado, datos técnicos verificables, selector de tema coherente. Sin información privada. |
| AC09 | Carga, vacío total, vacío de urgentes con otros pedidos, fallo parcial y backend no disponible se distinguen; reintento de lectura funciona y no presenta error como cero. |
| AC10 | Claro, oscuro y sistema; contraste y foco verificables, navegación accesible. |
| AC11 | No regresión visual/funcional de `/pedidos`, `/pedidos/[id]` y `/laboratorio`; preservar chips, drawer y laboratorio. No introducir nuevas rutas ni endpoints; diff productivo limitado a `apps/web/`. |
| AC12 | Build, typecheck, lint y pruebas existentes ejecutadas según scripts del repositorio; agregar pruebas focalizadas para datos/navegación/estados si corresponde. Documentar resultados reales y excepciones. Sin errores JS nuevos ni fallos de red no esperados. |

## 8. Entrega Antigravity

Consultar `docs/ui-reference/README.md`; ejecutar el protocolo de intercambio. Generar `v03-inicio-dashboard/entrega-frontend/resumen.md` con archivos, diferencias, limitaciones, dependencias, pruebas, resultados por AC01–AC12, estado de backend y recomendaciones. Guardar PNG reales sin escalado, `deviceScaleFactor: 1` o equivalente, bajo `capturas/`: normal 1920×1080, 1366×768, 820×1024, 390×844; oscuro escritorio y móvil; diagnóstico abierto; vacío y error; no regresión en Pedidos y Laboratorio. Evidenciar navegación filtrada y detalle por URL con capturas o resultados reproducibles. No usar la imagen de la maqueta como captura real.

Generar `docs/ui-reference/intercambio/v03-inicio-dashboard-entrega.zip` con exactamente README.md, `v03-inicio-dashboard/entrada/` y `v03-inicio-dashboard/entrega-frontend/`. Actualizar índice del README según protocolo sin sobrescribir entregas/ZIP anteriores. No incluir secretos ni datos privados. Informar ruta absoluta y criterios no cumplidos. No avanzar a v04 sin revisión/aprobación del propietario.
