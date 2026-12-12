# v05 — Laboratorio de simulación

**Iteración:** `v05-laboratorio-simulacion`  
**Ruta:** `/laboratorio`  
**Estado:** propuesta de diseño aprobada por el propietario para implementación frontend.  
**Referencias:** `referencia.html` (maqueta autónoma) y `referencia.png` (capturas de esa maqueta).  
**Precedencia:** este documento > HTML > PNG. Los datos, categorías, tiempos, eventos y estados de la maqueta son ilustrativos, no un contrato ni resultados del simulador real.

## 1. Base verificada y objetivo

Se revisó el ZIP `v04-productos-reglas-entrega.zip`, en particular `README.md`, `v04-productos-reglas/entrega-frontend/resumen.md` y las capturas `13-separacion-laboratorio-1920x1080.png` y `01-escritorio-normal-1920x1080.png`.

La captura 13 muestra que el Laboratorio todavía usa el shell estrecho original, dos accesos a Productos y reglas, los selectores de categoría y escenario, la ejecución y el historial de corridas independientes, además de una zona de resultados inicialmente vacía. La captura 01 muestra el lenguaje visual homologado de Productos (shell amplio, logotipo, navegación agrupada, superficies neutras, acento verde petróleo). El informe v04 confirma que `LabWorkbench.tsx` conserva la selección/ejecución, el inspector de línea de tiempo, enlaces al pedido generado y reinicio individual/global. No se dispone de una captura del resultado de una corrida ejecutada en la entrega v04 ni del código fuente productivo: el inventario exacto de campos y operaciones debe verificarse antes de implementar.

**Objetivo:** homologar la última pantalla existente y organizar el flujo técnico en seleccionar → ejecutar → consultar resultado → inspeccionar eventos/mensajería, sin cambiar la semántica del simulador. Reducir saturación y conservar todas las capacidades de prueba de las fases anteriores.

## 2. Alcance y límites

- Trabajar exclusivamente en los componentes de `apps/web/` necesarios para `/laboratorio`, sus estados de carga y sus pruebas frontend. Revisar `LabWorkbench.tsx`, `AppShell.tsx`, la ruta actual y los componentes de resultados/guías, utilidades y clientes que realmente utilicen. Nombres adicionales quedan a criterio del implementador.
- Se autoriza el ajuste mínimo de `AppShell` para aplicar a Laboratorio el patrón visual de Pedidos/Inicio/Productos; reutilizar tokens `.orders-scope`, iconos, logotipo, sistema de temas y navegación de cuatro rutas existente. No introducir otro shell global ni cambiar las demás rutas.
- Mantener `/`, `/pedidos`, `/pedidos/[id]` y `/productos` intactos en comportamiento y apariencia. No corregir aquí las observaciones móviles pendientes de v03, ni el formulario de alta de v04.
- Mantener el control de entorno en servidor y las restricciones existentes de los BFF/servicios. No ampliar disponibilidad a producción. No usar UI como único control de autorización. La ruta no autorizada debe conservar su comportamiento actual; no consultar ni revelar datos de laboratorio fuera de los entornos permitidos.
- No modificar `apps/api/`, `packages/contracts`, Prisma/PostgreSQL, Redis, Workers, Docker, WireMock, OAuth, reglas de negocio, archivos de escenarios o clientes de producción. No crear endpoints, migraciones ni nuevas dependencias innecesarias. No activar tráfico real a ML ni enviar mensajes reales.
- No copiar directamente el HTML o insertar sus fixtures en código productivo. El HTML es una prueba de composición e interacción, no una implementación del servicio.

## 3. Diseño e interacciones requeridas

### 3.1 Shell y encabezado

Reutilizar el shell homologado con `Laboratorio` seleccionado. Mantener los nombres y destinos actuales, incluyendo `Productos y reglas`. Encabezado `Laboratorio de simulación` y subtítulo `Prueba y revisa las automatizaciones sin afectar ventas reales.` Indicador ámbar de simulación y ambiente real del contexto, más una franja discreta de aislamiento/datos ficticios. Nunca deducir conectividad del color de un indicador. No mostrar servicios como operativos si no existe evidencia; conservar información técnica disponible sin convertirla en KPIs ficticios. Una sola acción contextual hacia `/productos`, además de su acceso normal en navegación. No reintroducir gestión de reglas inline.

### 3.2 Configuración de escenario

Dos selectores visibles (categoría y escenario), descripción completa del seleccionado y botón primario `Ejecutar corrida`. Reutilizar el catálogo real completo, claves, etiquetas, categorías, filtrado y descripción actuales. No reducir el catálogo a las seis opciones ilustrativas del HTML. Conservar la selección válida cuando cambie categoría según comportamiento existente; si queda inválida, seleccionar una válida conforme a las reglas actuales y no enviar un ID obsoleto. Mostrar de forma explícita catálogo vacío/error si corresponde. Durante ejecución indicar actividad, prevenir doble envío accidental y no permitir acciones concurrentes incompatibles; reutilizar el control de concurrencia existente. No cambiar parámetros de ejecución, reintentos, tiempos ni automatización. El informe v04 identifica `POST /api/lab/runs`; verificar el cliente existente y reutilizarlo.

### 3.3 Corridas de la sesión

Panel compacto con contador y lista seleccionable de corridas independientes. Mostrar identificación, escenario, resultado/estado y momento de ejecución si existen; ordenar de manera coherente con el historial actual, preferentemente reciente primero si no cambia su semántica. Resaltar seleccionada con borde/acento además del color. Conservar resultados anteriores al seleccionar/ejecutar otra corrida y no confundir corridas de sesión con pedidos de la bandeja. No inventar persistencia histórica ni duplicar corridas al cambiar de pestaña. Permitir plegar el historial; abierto por defecto en escritorio y plegado inicialmente en tableta/móvil. Mantener el contador cuando esté plegado. Al seleccionar o completar una corrida, hacer accesible su resultado en pantallas estrechas (desplazamiento puntual hacia el resultado o mecanismo equivalente, sin secuestrar foco; respetar movimiento reducido). Si cambia la selección, mostrar el resultado correspondiente; no mezclar eventos ni guías entre corridas.

### 3.4 Resultado

Usar un solo contenedor de resultados con cabecera compacta (identidad de corrida, escenario, resultado y fecha si existe). Tres pestañas internas: **Resumen**, **Línea de tiempo**, **Mensajería**. Mantener la corrida seleccionada al cambiar de pestaña. No disparar una nueva corrida por cambiar de pestaña. Si la implementación existente tiene otros campos/acciones, reubicarlos donde corresponda sin descartarlos; contrastar inventario previo y posterior en `resumen.md`.

- **Resumen:** mostrar estado del pedido, estado de contacto, resultado real de la automatización, aviso/motivo y demás información que ya devuelva el simulador. Mostrar faltantes como `No disponible`/`No evaluado` según los datos existentes; no usar un estado verde de éxito por defecto. Conservar enlace al pedido generado (`/pedidos/[id]`), solo cuando exista un identificador válido y usando el mecanismo actual. No fabricar pedidos ni asociar el enlace a la corrida equivocada. Resumen breve de mensaje/adjuntos si existen, con acceso a Mensajería.
- **Línea de tiempo:** conservar la secuencia original, marcas temporales reales, eventos repetidos, códigos y detalles diagnósticos existentes; legibilidad mediante filas o línea vertical compacta. No ordenar de forma que se oculten eventos fuera de orden, no deduplicar eventos de prueba ni reducir la secuencia a cuatro eventos ilustrativos. Conservar expansión/inspección de payloads o datos técnicos cuando estén disponibles; no renderizar HTML sin escapar ni mostrar secretos. Si no hay eventos, comunicarlo. No confundir hora local con UTC; reutilizar las utilidades existentes de fecha/zona.
- **Mensajería:** mostrar literalmente mensaje del vendedor, estado de contacto/resultado cuando sea pertinente, adjuntos existentes y guías asociadas a esa corrida; conservar saltos de línea, textos extensos y múltiples adjuntos, incluso si los textos son diferentes por producto. Si no hay mensaje, indicar ausencia según el resultado; no afirmar que fue enviado. Mantener claro que es simulación. Reutilizar `GuideAttachments` u otro visor existente si es compatible, con ampliación, manejo de errores, recarga autorizada y fondo adecuado para PNG en modo oscuro. No reevaluar plantilla ni enviar mensajes. No sustituir los PNG reales por imágenes de la maqueta.
- Accesibilidad: controles con nombre, pestañas con `aria-selected`/foco y teclas de flecha cuando se implementen como tablist, contenido asociado, orden lógico, Escape para modal de guía y devolución de foco. No ocultar datos esenciales solo por hover. Textos de estado comprensibles sin depender del color.

### 3.5 Herramientas avanzadas y operaciones de restablecimiento

Agrupar las acciones existentes de reset por corrida y global en una sección plegable cerrada inicialmente. Identificar claramente qué corrida se restablecerá; deshabilitar acción individual sin selección. La acción global `Restablecer todo WireMock` debe estar diferenciada visualmente como delicada. Añadir confirmación explícita antes de invocarla: título claro, explicación del alcance real de la operación verificado en el código, Cancelar con foco inicial y botón de confirmación inequívoco. Escape/cancelación nunca deben emitir solicitudes. Se propone también confirmación individual para evitar errores de selección. Durante la operación prevenir invocaciones simultáneas y mostrar estado; confirmar éxito solo tras respuesta exitosa. Ante fallo conservar la información previa cuando sea posible y mostrar error recuperable sin limpiar localmente de forma engañosa.

El informe v04 identifica `POST /api/lab/reset`; reutilizar el flujo actual, con sus parámetros y semántica exactos para individual/global. No asumir que reset elimina corridas o registros en BD: el HTML retira corridas **solo en memoria local** como demostración de confirmación, no como especificación del efecto productivo. Tras éxito, reconciliar con el resultado y comportamiento actual. No ampliar el alcance a PostgreSQL, a otros módulos o a producción. No ejecutar reinicios globales reales sobre el entorno del propietario para verificar el diseño; usar interceptación de red, fixture autorizado o entorno de pruebas aislado. Documentar claramente qué acciones se probaron con respuestas simuladas.

### 3.6 Estados especiales

- Inicial sin corridas: configuración accesible, historial vacío y panel de resultado con indicación de cómo empezar; no precargar resultados inventados.
- Carga del catálogo/ejecución: indicador de actividad y controles adecuados; no presentar datos ficticios como reales.
- Error de consulta/ejecución/reset: mensaje claro, mantener selección/resultado previos cuando el flujo existente lo permita y permitir recuperación mediante mecanismos actuales; sin reintentos automáticos nuevos ni reenvíos dobles.
- Resultado sin mensaje/guía/eventos: texto de ausencia, no error si el escenario lo prevé. Diferenciar corrida completada sin envío, fallo y resultado desconocido según datos reales.
- Texto extenso, escenarios con múltiples productos/guías, listas largas: sin pérdida de datos; permitir desplazamiento vertical natural. Si se necesita un scroller interno para información técnica, no generar desplazamiento horizontal global.
- Los controles `Solo maqueta: probar estado`, los tres resultados precargados y los enlaces demostrativos del HTML **no forman parte del producto final**.

## 4. Responsividad y temas

| Tamaño | Comportamiento |
| --- | --- |
| 1920×1080 y 1366×768 | Shell ampliado como v04, configuración/historial a la izquierda (aprox. 280–340 px ajustables), resultados a la derecha, herramientas avanzadas debajo. |
| 1024 / 1023 px | Validar transición sin recortes; por debajo de 1024 priorizar disposición apilada, historial plegable. |
| 820×1024 | Configuración a ancho disponible, historial plegado inicialmente y resultado debajo. Nombres largos legibles. |
| 390×844 y 320 px | Navegación inferior actual de cuatro accesos; botón Ejecutar alcanzable, controles táctiles de al menos 44 px, resultado fácilmente accesible al ejecutar/seleccionar. Reservar espacio para barra inferior. |

Usar tokens de tema existentes (`claro`, `oscuro`, `sistema`) y contraste legible. No cambiar el selector global ni sus preferencias. El PNG presenta vistas de ejemplo, no prescribe medidas exactas; adaptar a los componentes reales, evitando espacio desperdiciado o texto cortado. Mantener una acción principal por zona. Los labels de los selectores deben permanecer legibles y la descripción completa debe estar disponible aunque el control nativo trunque su selección.

## 5. Pendientes de backend (no implementar)

- Historial de corridas persistente/consultable entre sesiones si no existe, paginación/retención de logs y métricas agregadas del simulador.
- Nuevos escenarios, estados derivados, telemetría, detalles de eventos, reintentos automáticos o adjuntos que no estén actualmente expuestos.
- Cambios de alcance, semántica o atomicidad de reset, control de concurrencia de servidor o políticas de autorización nuevas.
- Conexión OAuth real, operaciones productivas, edición de reglas, y pendientes de persistencia de pedidos indicados en iteraciones anteriores.

Si un elemento propuesto no existe en los datos, usar ausencia explícita o adaptar el diseño a lo disponible y documentar la limitación. No crear rutas de API ni ajustar contratos para satisfacer la maqueta. Si la seguridad actual no permite una operación, no habilitarla desde UI.

## 6. Criterios de aceptación

| ID | Verificación obligatoria |
| --- | --- |
| AC01 | `/laboratorio` utiliza shell homologado, navegación actual y un único enlace contextual a Productos. Control de entorno y aislamiento sin regresión. |
| AC02 | Catálogo real completo y selección categoría/escenario/descripcion conservados; no se incorporan escenarios de la maqueta. |
| AC03 | Ejecutar usa el cliente y contrato existentes, refleja carga y error, bloquea doble envío accidental; no genera egreso a ML. |
| AC04 | Corridas independientes, selección y contador coherentes; seleccionar otra no altera ni mezcla resultados; historial plegable accesible. |
| AC05 | Resumen conserva aviso, contacto, resultado y campos existentes; enlace al pedido correcto cuando exista. No se muestran estados inventados. |
| AC06 | Línea de tiempo preserva eventos, orden y detalles reales, incluyendo duplicados/fuera de orden; cambiar pestañas no dispara otra ejecución. |
| AC07 | Mensajería conserva texto, saltos de línea y todas las guías reales; permite ampliación y contempla ausencia/error; no envía mensajes. |
| AC08 | Reset individual/global conservan parámetros y efectos actuales; global requiere confirmación; cancelación/Escape no emiten POST. Éxito/fallo y concurrencia tratados; pruebas sin reset global real sobre datos del propietario. |
| AC09 | Sin desbordamiento horizontal de página en 1920, 1366, 1024, 1023, 820, 390 y 320 px; ejecución, historial y resultados accesibles, barra móvil sin tapar controles. |
| AC10 | Claro/oscuro/sistema coherentes; teclado, contraste, estados no dependientes del color, foco y cierre de modales comprobados. |
| AC11 | Estado inicial vacío, carga, ejecución fallida, resultado sin mensaje/adjuntos y recuperación comprobados; controles de maqueta ausentes. |
| AC12 | Inicio, Pedidos, Detalle y Productos sin regresiones; solo cambios productivos en `apps/web/`. Compilación, typecheck, lint y pruebas existentes ejecutados, con cualquier fallo declarado. |

## 7. Validaciones y evidencias de Antigravity

Antes de tocar el código, inspeccionar los componentes y clientes del simulador, `docs/handoff/` relevante y contratos en modo solo lectura. Registrar qué capacidades existen y cómo se preservan. Usar scripts de compilación, typecheck, lint y test del repositorio, y pruebas focalizadas para selección de corridas, navegación de pestañas y confirmación/cancelación del reset. Verificar al menos un escenario con guía, uno sin grabado y uno de fallo/duplicidad si el catálogo existente los ofrece. No alterar fixtures ni base de datos para una captura; usar pruebas aisladas cuando sea necesario. Verificar autorización fuera de entorno mediante método seguro que no cambie la configuración productiva. Registrar diferencias entre mock/intercepción y prueba real, incluidas respuestas de reset. No declarar PASS si no existe evidencia suficiente.

Capturas originales sin reescalado (deviceScaleFactor 1), como mínimo:

- `01-escritorio-1920x1080.png`, `02-portatil-1366x768.png`, `03-tableta-820x1024.png`, `04-movil-390x844.png`: estado de configuración y resumen con una corrida válida.
- `05-oscuro-escritorio-1920x1080.png`, `06-oscuro-movil-390x844.png`.
- `07-timeline-1920x1080.png`, `08-mensajeria-guias-1920x1080.png`, `09-guia-ampliada-1920x1080.png` si existe guía compatible.
- `10-historial-seleccion-1920x1080.png`, `11-reset-confirmacion-1920x1080.png` (sin confirmar un reset global real), `12-estado-vacio-1920x1080.png`, `13-error-1920x1080.png`, `14-movil-resultado-390x844.png`.
- Evidencia de no regresión de Inicio, Pedidos y Productos; verificar también Detalle. Añadir capturas adicionales para probar los criterios si es necesario. Excluir datos privados, credenciales y tokens.

## 8. Entrega y restricciones de colaboración

Seguir `docs/ui-reference/README.md` de v04. Antigravity creará `v05-laboratorio-simulacion/entrega-frontend/resumen.md` con cambios, archivos en `apps/web/`, validaciones y resultados AC01–AC12, diferencias respecto a referencias, problemas, limitaciones, pendientes backend y recomendaciones. Referencias de capturas mediante `./capturas/`. Actualizar índice del README sin sobrescribir entregas previas. Crear `docs/ui-reference/intercambio/v05-laboratorio-simulacion-entrega.zip` con README, entrada/ y entrega-frontend/ de esta iteración únicamente. Informar ruta absoluta y cualquier criterio no verificado. No avanzar a otra iteración.

**Validación del diseño:** se probó el HTML aislado con Chromium a siete tamaños (1920, 1366, 1024, 1023, 820, 390 y 320 px de ancho), sin desbordamiento horizontal de página; selección de categoría/escenario, nueva corrida local, pestañas/teclado, cambio de corrida, visor de guía, cancelación y confirmación local de resets, estados demostrativos y modo oscuro. Sin errores JavaScript detectados en esas pruebas. Esto no prueba el código productivo, seguridad real, contratos ni WireMock. El navegador del entorno bloqueó URL `file://`; se cargó el HTML mediante `page.set_content` para probarlo sin red. El HTML es autónomo y no necesita recursos externos.
