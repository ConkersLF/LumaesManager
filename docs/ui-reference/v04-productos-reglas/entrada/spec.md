# v04 — Productos y reglas de personalización

**Estado:** diseño aprobado para implementación. **Ámbito:** frontend (`apps/web/`). **Base:** entrega v03 (`v03-inicio-dashboard-entrega.zip`) y comportamiento de pedidos v01/v02. El módulo administra reglas ya existentes, no el catálogo comercial real de Mercado Libre.

## 1. Evidencia y objetivo

La captura `13-no-regresion-laboratorio-1920x1080.png` de v03 muestra 15 reglas en `/laboratorio`, con tarjetas extensas: nombre, identificador, SKU, variantes, tipografías, plantilla y guía PNG; existe el botón «Nueva regla». El encabezado indica que se consultan mediante `GET /api/lab/listing-rules` y se combinan reglas iniciales y altas guardadas en PostgreSQL. El resumen v03 documenta `AppShell` con variantes de shell, tema sistema/claro/oscuro y aislamiento de laboratorio (`isLabAuthorizedEnv()`). El informe v01 documenta `GuideAttachments.tsx` con ampliación y recarga mediante GET; reutilizarlo si resulta compatible. El README v03 remite a `docs/handoff/FRONTEND.md`, `GUIAS_FRONTEND.md` y `ALTA_REGLAS.md` para capacidades reales.

**Objetivo:** separar configuración de productos y herramientas de simulación, reduciendo espacio visual y facilitando la búsqueda y consulta de reglas. Conservar alta, guías, reglas y escenarios. No se ha inspeccionado código fuente directamente desde ChatGPT: Antigravity debe verificar capacidades y permisos antes de implementar.

## 2. Prioridad de referencias

1. Este `spec.md` prevalece en alcance, comportamiento y aceptación.
2. `referencia.html` es una maqueta autónoma de distribución, estados e interacciones.
3. `referencia.png` reproduce capturas de la maqueta (no del frontend productivo).

La maqueta incluye 7 registros de ejemplo, seis basados en productos visibles de simulación y uno sintético sin guía para demostrar el filtro. No representa las 15 reglas reales. Los textos, IDs y valores de ejemplo, guía ilustrada y formulario local **no** son contratos ni semillas para producción. No copiar HTML de forma literal.

## 3. Alcance, navegación y autorización

- Nueva vista «Productos y personalización» (ruta propuesta `/productos`, verificar colisión; si existe una ruta adecuada, reutilizarla y documentar la ruta final). Solo una entrada nueva «Productos y reglas» en el shell existente y equivalente en móvil, visible únicamente donde esté permitido acceder a reglas. No crear enlaces a módulos futuros.
- Excepción explícita al aislamiento de rutas: se permite modificar el mínimo de `AppShell` para registrar navegación, estado activo y reutilizar tema/layout, y el mínimo del Laboratorio para sustituir el bloque de gestión de reglas por un enlace a la nueva vista. No rediseñar el resto del Laboratorio. Mantener sus escenarios, su selección de reglas, operaciones y referencias a guías que sean necesarias para simular.
- Mantener la misma fuente de datos, la misma autorización y el aislamiento de entorno. Aplicar la comprobación en servidor/ruta y en las operaciones existentes; ocultar un enlace en la UI no es control de acceso. No exponer endpoints de laboratorio en producción, ni mover secretos al cliente. Reutilizar el acceso existente; fuera del entorno autorizado, no cargar datos de simulación ni ejecutar operaciones; aplicar el patrón actual de denegación o estado no disponible.
- Si separar la vista no es viable sin API/BD/contratos nuevos o cambios de autorización, **no sortear las restricciones**: mantener el bloque en `/laboratorio` y aplicar la tabla, filtros y detalle en ese bloque solo si puede hacerse con los recursos existentes. Documentar la nueva ruta como pendiente de backend o dependencia según corresponda, y declarar no cumplido el criterio AC01. No duplicar el alta ni el origen de datos. Si el bloque es necesario para seleccionar reglas durante simulación, conservar esa selección contextual y enlazar a la administración.
- Conservar comportamiento y diseño de `/`, `/pedidos`, `/pedidos/[id]`, `/laboratorio` salvo los cambios de navegación y extracción expresamente indicados. No resolver los pendientes de Inicio (metadatos móviles, separador huérfano) en esta iteración.

## 4. Diseño visual y datos

Reutilizar tokens de `.orders-scope`, componentes existentes, tipografía, márgenes, colores (petróleo y acentos LUMAES), badges, focus y tema del frontend actual. No introducir sistema de diseño nuevo. Título «Productos y personalización» y subtítulo «Administra reglas de grabado, variantes y guías por publicación». Mostrar contexto de simulación y origen de datos según estado real; nunca insinuar catálogo conectado a ML.

### 4.1 Indicadores

Cuatro tarjetas compactas (accesibles mediante botones, `aria-pressed`):

| Indicador | Cálculo sobre el conjunto disponible de reglas únicas | Al activar |
|---|---|---|
| Reglas configuradas | Todas las reglas únicas según identidad canónica actual | Personalización y guías: todas |
| Con personalización | Al menos una variante o regla efectiva requiere grabado | Personalización: con grabado, guías: todas |
| Sin personalización | Todas las variantes aplicables son estándar (sin grabado) | Personalización: estándar, guías: todas |
| Sin guía | Regla con grabado y cero guías adjuntas | Personalización: con grabado + guías: sin guía |

Contadores independientes de filtros activos, coherentes con el conjunto consultado. «Sin guía» es un subconjunto de con grabado, no un total sumable. Una regla estándar sin guía no se considera incompleta. El selector «Guías: Sin guía» por sí solo sí incluye reglas estándar sin adjuntos. No equiparar ausencia de datos/error con cero, ni deducir reglas de un SKU o nombre. Si existen reglas sin variantes o con configuración indeterminada, conservar su estado real y mostrarlas como «Sin determinar»; no clasificarlas como estándar ni personalizadas por defecto. Usar la función de regla efectiva vigente, no crear reglas de negocio nuevas. Si la fuente es parcial/paginada, indicar ámbito de conteo y no presentar valores como catálogo global; respetar paginación y documentar si faltan agregados. Si los datos no permiten calcular un KPI, mostrar `—` sin navegación engañosa y registrar pendiente.

### 4.2 Filtros y tabla

- Búsqueda por nombre, identificador de publicación y SKU (incluidos los de variantes si el recurso los devuelve). Insensible a mayúsculas y acentos para textos; no modificar IDs almacenados.
- Dos selectores visibles: Personalización (Todas / Con grabado / Estándar), Guías (Todas / Con guía / Sin guía). Si existe estado indeterminado, dar acceso mediante filtro o «Todas», no perder filas.
- Los filtros se combinan por AND. Las tarjetas ajustan ambos selectores al criterio descrito y conservan búsqueda. Al modificar selectores o quitar chips, recalcular tarjeta activa coherentemente. «Limpiar» restablece los criterios. Mostrar chips removibles independientes para búsqueda/personalización/guías y conteo `X de Y` basado en datos reales; no chip para valores por defecto. No solicitar filtros de servidor inexistentes ni hacer peticiones por cada pulsación si el listado ya es local. Conservar filtros, desplazamiento y selección al cerrar detalle; reutilizar URL si el patrón actual lo permite, no introducir routing complejo solo para ello.
- Tabla: Producto / publicación, SKU, Variantes, Personalización, Guías y Acción. Mostrar conteo real de variantes y cuántas llevan grabado si está disponible. Regla mixta: etiqueta «Con grabado» más desglose (p. ej. 3 de 4), no implica todas las variantes personalizadas. Mostrar cantidad de guías o «Sin guía», resaltar en ámbar solo cuando corresponda a grabado. Datos ausentes como `—` o «Sin determinar».
- Orden estable según fuente o nombre/identidad, no duplicar filas al combinar reglas base y altas: respetar la precedencia de backend. Conservar acceso al conjunto completo y paginación si existe. Una acción «Ver» por registro, con nombre accesible. No desplegar imágenes/plantillas largas en tabla. Textos extensos con wrap o truncado accesible sin perder identificador en detalle.

### 4.3 Detalle lateral y guías

Abrir drawer (reutilizar patrón de Pedidos si es compatible, sin modificar su comportamiento). Título y metadatos del producto, identificador y SKU. Secciones: variantes con clasificación individual, plantilla de solicitud tal como está registrada (con variables y saltos de línea intactos, sin evaluación ni envío), tipografías, guías adjuntas (todas con nombre, miniatura cuando exista, metadatos y ampliación). Mostrar estados vacíos por sección. Reutilizar visor de guías existente, carga/recarga GET y errores; no regenerar archivos ni convertir una vista previa en escritura. Cerrar con botón/Escape, foco inicial y retorno al elemento de origen, modal de guía encima del drawer: Escape cierra primero la guía. Bloquear scroll de fondo si el patrón modal lo exige; conservar filtros/lista/scroll. No agregar editar, eliminar, desactivar, publicar, sincronizar o enviar mensajes si no están disponibles; quedan fuera de alcance incluso si parecen simples. Si el detalle requiere datos no disponibles, indicar sin datos y documentar pendiente, no rellenar con ejemplos.

### 4.4 Alta de reglas

Botón «Nueva regla» visible donde esté autorizada y funcional mediante **flujo ya implementado**. Inspeccionar `docs/handoff/ALTA_REGLAS.md`, validaciones y componentes/operaciones existentes. Reutilizar campos completos, validación, carga/adjuntos, manejo de errores, cancelación y reglas de duplicidad, así como la persistencia existente; no usar formulario simplificado de la maqueta ni ampliar endpoints. Tras alta confirmada por el backend, refrescar lista/KPIs con los mecanismos existentes; no afirmar éxito antes de confirmación. Conservar filtros o ofrecer acción clara para localizar la regla si quedó fuera del filtro. Ante error preservar campos y no duplicar altas; proteger doble submit. Si se depende de un contexto del Laboratorio inseparable sin backend, conservar la operación allí y proporcionar acceso contextual permitido; reportar diferencia y AC correspondiente. No ejecutar pruebas destructivas; usar entorno de simulación y datos temporales de prueba autorizados, documentar cómo se aislaron sin resetear datos del usuario.

## 5. Adaptación y accesibilidad

- Escritorio 1920×1080 y 1366×768: tabla, cuatro indicadores en una fila, anchura flexible. Tableta 820×1024: tarjetas de lista compactas, filtros en filas, indicadores 2×2; no depender de scroll horizontal. Móvil 390×844: indicadores 2×2, búsqueda y filtros compactos, tarjetas con SKU/ID, variantes, estado, guía y acción visible. Por debajo de 1024 CSS px preferir tarjetas como v02 (si el shell usa otros breakpoints, mantenerlos coherentes; evitar desbordamiento a 1023/1024). Validar también 320px. El drawer ocupa pantalla completa en móvil; el menú inferior no tapa acciones o última tarjeta. La navegación de 4 elementos debe seguir siendo usable y accesible, sin recortes.
- Claro, oscuro y sistema: reutilizar tema real, sin hardcodear colores de fondo o texto incompatibles; la imagen de la guía no debe invertirse. Contraste, etiquetas visibles, focus, semántica de botones/inputs, teclado, orden lógico, `aria-live` para resultados/errores. Acciones táctiles de 44px en móvil. Estados no dependen solo de color.

## 6. Estados y restricciones

Carga: skeleton y KPIs `—`, nunca ceros de carga. Éxito sin reglas: mensaje claro y alta disponible si autorizada. Filtros sin coincidencias: ofrecer limpiar. Error de consulta: mensaje y reintento real con mecanismo existente, no fingir datos; si hay cache previa identificada, distinguirla como desactualizada. Guía no disponible: mensaje por adjunto y recarga existente. Alta: validando/guardando/error/éxito conforme flujo real. La sección «Estados de la maqueta» y los botones de ensayo local no son parte del frontend de operación.

**No modificar** apps/api, packages/contracts, Prisma/BD, Redis, Workers, Docker, WireMock, configuración OAuth, reglas de negocio ni dependencias ajenas; no instalar dependencias nuevas innecesarias; no llamadas reales a ML ni publicación/mensajería. Solo cambios productivos necesarios en `apps/web/`. No cambiar componentes compartidos de manera que afecten otras vistas.

**Pendiente de backend (si aplica):** catálogo real sincronizado desde ML; CRUD adicional de reglas/guías no soportado; agregación/paginación global si la fuente actual es parcial; autorización/endpoint de reglas para operación productiva si depende del laboratorio; campos no devueltos por la fuente. No implementar ninguno como parte de v04. Los pendientes de v01–v03 siguen vigentes.

## 7. Criterios de aceptación verificables

| ID | Comprobación | Resultado esperado |
|---|---|---|
| AC01 | Ruta y navegación en ambiente autorizado/no autorizado | Vista independiente accesible solo en condiciones existentes; enlace contextual reemplaza gestión duplicada en Laboratorio; escenarios intactos. Si no es viable, fallback documentado y AC no cumplido. |
| AC02 | Listado con reglas iniciales y altas existentes | Datos reales del recurso, sin duplicados, ningún valor de maqueta, sin pérdida de variantes ni acceso al resto de registros. |
| AC03 | KPIs y clasificación con reglas mixtas, estándar, personalizadas sin guía e indeterminadas si existen | Totales coherentes, no doble conteo, clic ajusta filtros; ausencia/error no muestra ceros falsos. |
| AC04 | Búsqueda y filtros combinados, chips individuales y limpiar | Coincidencias correctas y conteo actualizado; chips no afectan otros filtros; todos recuperables. |
| AC05 | Tabla y cards | Todos los campos acordados (o marcador honesto de ausencia), acción Ver accesible, sin imágenes gigantes ni pérdida de datos. |
| AC06 | Drawer | Variantes, plantilla, tipografías, guías completas; cierre conserva filtros, scroll y foco. |
| AC07 | Guías | Miniatura/visor ampliado y fallo/recarga si soportado; Escape cierra guía antes de drawer, sin POST de recarga. |
| AC08 | Alta existente | Campos/validaciones preservados, resultado real y refresco coherente; error/cancelación sin duplicar. Si no es viable en nueva vista, documentar fallback y criterio parcial. |
| AC09 | Responsive 1920, 1366, 820, 390, 320 y frontera 1023/1024 | Sin scroll horizontal de página, Ver accesible, menú usable, drawer y última tarjeta no tapados. |
| AC10 | Tema claro/oscuro/sistema, foco, teclado y lectores | Contraste y estados textuales; selección, cierre y restauración de foco comprobados. |
| AC11 | Carga, vacío real, vacío por filtros y error/reintento | Sin datos ficticios ni falsa disponibilidad; reintento real recupera si fuente vuelve. |
| AC12 | No regresiones y límites | Inicio/Pedidos/Detalle y escenarios de Laboratorio conservados, sin cambios fuera del alcance, build/typecheck/lint/test y consola sin errores inesperados. |

## 8. Validaciones y entrega Antigravity

Inspeccionar scripts actuales, ejecutar build, typecheck, lint y tests existentes; añadir pruebas frontend para clasificación, filtros, estados y navegación cuando corresponda. Validar en navegador real las resoluciones y estados descritos, con datos de simulación existentes, sin exponer datos de compradores ni credenciales. Registrar cualquier criterio parcial/fallido (no marcar PASS sin evidencia); distinguir pruebas unitarias, navegador y operaciones reales. Verificar diff final limitado a `apps/web/` y documentación de esta iteración, con cambios de navegación autorizados y sin alterar otras entregas.

Crear `entrega-frontend/resumen.md` y `capturas/` con resolución original, incluyendo: escritorio 1920×1080, portátil 1366×768, tableta 820×1024, móvil 390×844; oscuro escritorio y móvil; filtros combinados/chips; drawer y guía ampliada; alta (sin secretos), estados vacío/error; captura de Laboratorio tras separación y no regresión Inicio/Pedidos. Actualizar índice README sin reescribir entradas antiguas. Generar `docs/ui-reference/intercambio/v04-productos-reglas-entrega.zip` según README: README, carpeta entrada y entrega-frontend de v04 exclusivamente. No incluir credenciales, `.env`, BD, código productivo o datos privados. Entregar ruta absoluta, cambios, resultados y pendientes. No avanzar a v05 sin autorización.
