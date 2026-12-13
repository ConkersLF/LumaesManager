# Lumaes Manager · UI/UX v07 — Bandeja de pedidos comerciales de contrato

**Alcance:** implementación frontend únicamente. F10.2A terminada en testing privado; cuenta real, monitor comercial y automatización deshabilitados. Base de backend validada: `checkpoint-f10-monitoreo-comercial`, `c95fa3e0941f83831c81b635acf64246de0ddcac`. F10.2A sigue local, sin commit: conservar todos sus cambios. **No sustituirlos por el checkpoint anterior.**

## 1. Fuentes y objetivo

Leer primero `AGENTS.md`, `docs/ui-reference/README.md`, entregas v01, v02 y v06, y `docs/auditoria/f10-2a-preparacion-frontend/{handoff-ui-v07-pedidos,contratos-administrativos,guia-entorno-antigravity,datos-testing-frontend,seguridad-aislamiento,pendientes}.md`. Confirmar rutas reales de UI y contrato ejecutable `packages/contracts/src/admin-sales.ts`. La especificación de F10.2A prevalece sobre el HTML si hay discrepancia. El HTML autónomo ilustra interacciones con datos de ejemplo locales; no es el código de aplicación, ni una captura de datos reales, ni fuente de mocks productivos. El PNG es una captura de dicho HTML.

Actualizar la pantalla existente `/pedidos` para consultar órdenes proyectadas de contrato, conservar la experiencia histórica v01–v06, reducir ruido y distinguir con claridad integridad y estados comerciales. No añadir una pestaña al menú principal. No rediseñar otras pantallas. Conservar componentes, logo, tokens de color, tipografía sans del sistema, tema, accesibilidad, navegación y responsividad. No imponer una fuente global nueva.

## 2. Selección de fuente y seguridad

- Dentro del perfil privado F10.2A habilitado, mostrar dos opciones visuales: Contrato de prueba y Laboratorio. Selección de vista únicamente, no de negocio/vendedor/conexión/generación/ambiente/modo. En el perfil privado puede abrirse Contrato por defecto. En perfiles donde no se habilitó el contrato, conservar el recorrido previo sin intentar obtener acceso. Resolver disponibilidad con el mecanismo server-side ya existente; no tocar backend para exponer nuevos datos. Si no hay señal segura, conservar la vista histórica por defecto y documentar el bloqueo.
- Laboratorio conserva funcionalidad, datos, acciones y rutas históricas intactas. No fusionar, sumar ni sustituir fuentes. Si contrato falla, mostrar error, nunca hacer fallback silencioso a Laboratorio. Cambiar fuente cancela la lectura anterior y no propaga filtros incompatibles.
- Etiquetas permanentes `Contrato de prueba`, `Testing`, `Solo lectura`, `Comercial deshabilitado`. Solo aceptar contrato cuyo decodificador confirme `source=contract`, `environment=testing`, `commercial=false`, `automationAllowed=false`. El navegador no activa modos de operación.
- No mostrar credenciales, cookies, datos de comprador, configuración privada, URLs internas ni controles operativos. No consultar servidores de Mercado Libre. No envío, edición, marcado de leído, sincronización manual, reintentos de trabajos ni exportaciones nuevas. Actualizar consulta = repetir GET local, no invocar sincronización del proveedor.

## 3. Contrato real y manejo de datos

`GET /api/admin/sales` relativo al mismo origen, `credentials: 'same-origin'`, `cache: 'no-store'`; sin cabeceras de identidad. Validar estado HTTP y luego `readSales` / `SalesList` desde `@lumaes/contracts`. Reutilizar cliente existente si procede. No crear otro BFF, endpoints, schemas ni interceptores. No importar Prisma en cliente. No usar datos estáticos para completar el UI. Cancelar peticiones obsoletas y evitar sobrescritura por respuesta tardía.

|Parámetro|Semántica|
|---|---|
|limit|1–50; elegir 10 por defecto para la nueva vista (API por defecto 20); opciones 10, 20, 50|
|offset|0–10000; no superar límite|
|external|exacto, de 1 a 30 cifras, conservar como string|
|status|estado original de orden exacto|
|payment|existe al menos un pago cuyo status.raw coincide; no equivale a liquidación total|
|review|true/false según reconcile|
|incomplete|true si quality distinta de valid; false si valid|
|from / to|observed UTC, inicio inclusivo, fin exclusivo|

Todos opcionales salvo elección local de limit/offset. Filtros combinados AND en servidor; no filtrar solo página actual. No enviar claves repetidas, parámetros vacíos ni selectores de ámbito. status/payment aceptan ASCII letras, números, guion, punto y guion bajo hasta 80 caracteres. Reiniciar offset al aplicar o limpiar filtros y cambiar tamaño de página. Mostrar chips removibles y botón limpiar. Conservar filtros al actualizar o volver de vista si es viable con patrón existente. Validar fecha y orden exacta; al usar selector de día local convertir a UTC con zona America/Mexico_City; día final inclusivo en UI se traduce al comienzo del siguiente día exclusivo para API. No aplicar un desfase fijo general; el HTML únicamente aproxima fechas de la muestra de diciembre 2026. Etiquetar “Observada”, no “Fecha de compra”. Mostrar zona horaria en ayuda o tooltip. No inferir fechas de compra/entrega.

La respuesta incluye limit, offset, total y rows. `total` raíz = conteo filtrado de órdenes, distinto de `row.total` (importe). Mostrar rango desde offset+1 hasta offset+rows.length y total. Siguiente cuando offset+rows.length<total y nuevo offset permitido. Si se alcanza límite de 10000, solicitar acotar período. Anterior no negativo. Si se reduce total y página queda fuera de rango, volver a una página válida o a inicio con una consulta controlada, sin bucles. Ordenamiento fijo observado desc, UUID interno asc; no crear dropdown de sort no soportado. Las páginas sucesivas pueden cambiar, no prometer snapshot global.

## 4. Composición visual

Encabezado Pedidos, actualización de consulta, selector de fuente, banda discreta de seguridad, panel de filtros, tabla y paginación. Evitar cinco tarjetas de KPI que repitan Inicio: los KPI agregados se reservarán para v10. Mantener revisión en color ámbar, cancelación roja, pagos aprobados en verde, desconocidos neutrales, acompañados de texto. Una fila por orden; las referencias compartidas no convierten órdenes en duplicados.

|Columna|Campo y regla|
|---|---|
|Orden / observación|external sin pérdida; observed visible, updated y synced opcionales en resumen|
|Estado orden|status original con etiquetas conocidas, desconocido explícito conservando valor original|
|Pagos registrados|payments[].status.raw y known; si múltiples, presentar estados distintos o resumen explícito de pagos múltiples; sin pagos = no disponible, nunca deducir por status de orden|
|Líneas / unidades|lineCount y units; null = no disponible; 0 real = 0; no equivale a piezas grabadas|
|Paquete / envío|pack y shipment textuales, null = sin referencia; no inferir estado de envío|
|Total orden|total decimal textual, currency; null no disponible; nunca confundir con paid, facturación, utilidad o importe liquidado|
|Revisión / calidad|reconcile y quality independientes; mostrar valid/unknown/incomplete y motivos disponibles; no inferir gravedad por cancelación|
|Ver|expandir resumen de la fila ya recibida: synced, updated si disponible, reasons y paid si disponible; no construir todavía v08 ni abrir detalle histórico usando IDs de contrato|

No usar Number ni parseFloat para IDs, cantidades o dinero. Usar texto/formatos exactos o utilidades existentes de decimal; manejar null, moneda faltante y precisión. No mostrar datos de compradores, nombres de artículos, SKU por línea, clasificación agregada de personalización, urgencia logística ni instrucciones de grabado: no están en el contrato de listado. No solicitar detalle por cada fila (N+1). El detalle completo se desarrollará v08 con `GET /api/admin/sales/{external}`. La acción Ver del prototipo es un resumen provisional realista de la fila, no un detalle comercial completo.

## 5. Estados, responsividad y accesibilidad

- Carga inicial, actualización en curso, éxito, vacío sin filtros, vacío por filtros, datos incompletos, revisión, estados desconocidos, múltiples pagos, ausencia de pagos y referencias nulas. Nunca presentar error como 0 ventas. Distinguir datos obsoletos si se conserva última respuesta; no etiquetarla actual después de error.
- 400 corregir parámetros; 401 flujo de login existente; 403 acceso denegado (no fallback); 404 ruta/ámbito no disponible, no lista vacía; 503 indisponibilidad (corte, generación, base, perfil), 504 timeout; 405 mensaje seguro; JSON inválido/decodificador fallido = error de contrato; reintento manual GET limitado. No imprimir errores crudos.
- Escritorio: tabla compacta, ancho disponible, identificadores legibles/copiables, controles alineados. Portátil: reducir espaciado y llevar referencias secundarias a resumen si es necesario. Tableta y móvil: cards o presentación responsiva coherente con v02; no scroll horizontal de la página a 390px. No ocultar estado o calidad; mantener referencias disponibles en resumen si se ocultan visualmente. Filtros adicionales plegables, chips accesibles, botones táctiles, foco visible, teclado y etiquetas; ARIA solo donde corresponda. Tema oscuro con contraste. No copiar los controles de escenarios del HTML ni su menú ficticio al frontend.

## 6. Entorno para validar

Usar solo proyecto existente `lumaui102`. PowerShell 7 y Docker Desktop. Desde `D:\Desarrollo\LumaesManager` (consultar guía original antes de ejecutar):

```powershell
./scripts/frontend-testing.ps1 stop
./scripts/frontend-testing.ps1 build
./scripts/frontend-testing.ps1 start
./scripts/frontend-testing.ps1 seed -Data normal
./scripts/frontend-testing.ps1 check -Data normal
./scripts/frontend-testing.ps1 browser
```

Si está detenido, verificar status y aplicar secuencia apropiada. No ejecutar init de nuevo ni crear proyecto por iteración. La URL de testing es `https://127.0.0.1:3447/login`, únicamente loopback y entrada TLS autorizada. El administrador ficticio está en archivo privado indicado en la guía; no mostrar/copiar credenciales en entrega. Edge usa perfil efímero específico; si la política del equipo lo impide, Chromium interno y documentar. No cambios DNS, hosts, TLS global, redes, archivos .env habituales ni servicios comerciales. No publicar puertos internos. Tras cambios de frontend se requiere stop/build/start, sin hot reload. Validar `normal`, `empty`, `exceptions`; no modificar la DB manualmente. `cut`/`resume` de lectura de testing solo consola según guía, no confundir con interruptor F10; comprobar error y restituir. Al terminar dejar perfil normal, detener entorno según guía, conservar volúmenes, redes e imágenes de lumaui102. No limpiar Docker ni tocar lumareg102 salvo procedimiento expresamente autorizado para regresión.

## 7. Criterios de aceptación / evidencias

1. Lecturas reales autenticadas Next BFF → Fastify → PostgreSQL sin interceptar; 54 órdenes en normal y paginación real (50+4), búsqueda exacta `9007199254740993123`, filtros combinados y total de servidor; verificar `9007199254740993124` comparte paquete y `9007199254740993125` sin envío. Identificador de 19 dígitos no alterado.
2. Revisión y calidad independientes; sin inferir importe pagado, múltiples pagos, null, unknown, estados no reconocidos. Ver resumen sin N+1. Empty y exceptions, sesión expirada, acceso denegado, indisponibilidad, parámetros incorrectos; cuando un caso no pueda reproducirse por ambiente, cubrir con prueba unitaria y distinguirla de E2E.
3. Sin cambios visuales en Inicio, Productos, Laboratorio, Integración, Login ni detalle histórico. Sin modificación de lógica de negocio, BFF, schemas, migraciones, seguridad ni scripts operativos. Si falta un campo o contrato, documentar bloqueo, no modificar backend.
4. Desktop 1920x1080, portátil 1366x768, tableta 820x1024, móvil 390x844, tema claro/oscuro, filtros activos, vacío, error y resumen. Capturas de la implementación real, sin credenciales ni cookies. Verificar navegación teclado, controles tactiles y no desbordamiento.
5. Build, typecheck, lint y suite disponible: referencia 395 pruebas/23 archivos, 79 escenarios. Añadir pruebas frontend para decodificación/estado/paginación y regresión según estructura existente. No afirmar pruebas no ejecutadas; si hay bloqueo documentar. No repetir ensayo 15 min, 1200 jobs ni toda infraestructura fuera de alcance UI; preservar pruebas existentes.

## 8. Entrega

Implementar solo `apps/web` (componentes, vistas y pruebas frontend; no modificar BFF). Actualizar `docs/ui-reference/README.md` y escribir `docs/ui-reference/v07-pedidos-comerciales/entrega-frontend/resumen.md` con inventario, decisiones, diferencias de referencia, rutas, campos utilizados, pruebas, capturas y bloqueos. Guardar capturas en `entrega-frontend/capturas/`. Generar `docs/ui-reference/intercambio/v07-pedidos-comerciales-entrega.zip` con README, entrada y entrega frontend saneados. Informar ruta absoluta. No incluir secretos, datos reales, logs brutos ni configuraciones privadas. No modificar archivos de fases anteriores, no commit/tag/push/reset/clean, no limpiar Docker, no activar comercial, no iniciar v08/v09/v10 ni F10.2B/F11. Si hay cambios legítimos del propietario conservarlos. Detener al concluir v07 y esperar autorización de la siguiente versión.
