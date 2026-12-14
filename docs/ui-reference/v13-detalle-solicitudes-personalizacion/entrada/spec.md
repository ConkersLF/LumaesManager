# UI v13 · Detalle de solicitudes de personalización

## Objetivo y alcance

Añadir una vista de solo lectura al detalle comercial existente v08 (`/pedidos/contrato/[external]`). Mantener intactas la información general, las referencias logísticas, pagos, integridad, regreso con filtros de v07 y la ruta histórica `/pedidos/[id]`. No crear una pestaña principal. La propuesta visual utiliza dos pestañas secundarias: **Información general** (predeterminada para conservar v08) y **Personalización e historial** (`?vista=personalizacion`, propuesta: integrar sin perder los parámetros de retorno existentes). La referencia HTML abre la segunda pestaña para ilustrar la novedad. No es un diseño para editar instrucciones individuales, administrar respuestas ni enviar mensajes.

Base: F11.5, v11 y v12. Último checkpoint `checkpoint-f11-automatizacion-personalizacion`, 558 pruebas / 32 archivos, 79 escenarios, 14 migraciones reportados después de v12. Preservar los cambios sin consolidar de F11.5 y v11–v12. Solo `apps/web` (componentes, páginas, librerías y pruebas de frontend, sin modificar BFF existente) y documentación UI.

## Diseño

Conservar AppShell, colores, densidad, tipografía, tema claro/oscuro y navegación. Mantener el encabezado, identificación de orden y franja permanente de contexto de contrato de prueba, testing, comercial y automatización deshabilitados. La cabecera de v08 sigue consumiendo su contrato existente; no derivar pagos, envíos o totales de las evaluaciones de personalización.

En Personalización e historial:

- Columna izquierda: evaluación persistida por solicitud, identificador, paquete si existe, resumen de cantidades por clasificación y líneas con publicación/variante, SKU si existe, orden de origen si el contrato la incluye, cantidad, clasificación, regla y versión. Diferenciar cantidades de una orden de cantidades cubiertas por una evaluación de paquete. No sumar evaluaciones históricas repetidas ni deducir números a partir de una página.
- Paginación real por evaluación. Si hay varias evaluaciones en una página, ofrecer selección/listado accesible, identificando claramente la evaluación elegida; conservar historial y evitar mezclar registros de solicitudes diferentes. La maqueta enseña una evaluación por página únicamente para facilitar la demostración; no imponerlo al contrato.
- Columna derecha: decisión registrada, su estado y motivo, indicación de vigencia solo cuando acreditada, versión de plantilla relacionada, borrador vigente si presente y estado de contacto. Distinguir decisión histórica de vigente. El estado DRAFT_READY no demuestra disponibilidad actual del texto ni transmisión.
- Historial de decisiones en un bloque secundario, con detalles expandibles, identificadores y fechas. Historial de contacto: lista de todas las intenciones vinculadas a la solicitud seleccionada, su estado, referencia de decisión, versión de plantilla del intento cuando disponible, auditoría expandible con estado, hora y motivo. El prototipo muestra una intención de ejemplo; no limitar la interfaz a una sola intención ni ocultar las demás.
- En móvil apilar bloques, adaptar filas a tarjetas, mantener identificadores completos con salto de línea, controles táctiles >=44px, navegación por teclado y foco visible. Verificar 1920×1080, 1366×768, 820×1024, 390×844 y 320×640, claro/oscuro. No corregir globalmente el truncamiento preexistente de AppShell dentro de esta entrega.

## Fuentes y contratos efectivos

Consultar `docs/auditoria/f11-5-preparacion-frontend-automatizacion/handoff-ui-v13-detalle-personalizacion.md`, `contrato-detalle-personalizacion.md`, `inventario-contratos.md`, `seguridad-bff.md`, `datos-testing-frontend.md`, `guia-entorno-antigravity.md`, `pendientes.md`, `packages/contracts/src/index.ts` y los informes v07, v08, v11, v12. Inspeccionar los tipos reales; no derivar un esquema JSON de la maqueta.

`POST /api/admin/catalog` del mismo origen, operación pasiva principal:

```json
{"op":"orderPersonalization","sale":"9007199254740993123","page":1,"size":10}
```

`LocalOrderHistory`: venta (`sale`, ID externo en cadena), `pack` opcional/nulo, `requests` paginadas por evaluación, cada solicitud con `evaluation` (líneas, clasificación, versión de regla, cantidades, resumen), `records` de decisiones y `sends`. Parámetros page/size enteros positivos, predeterminados 1/20, máximo 50. Paginación offset puede variar; no asumir snapshot inmutable entre páginas. Utilizar metadata real y recargar cuando cambie el total. No filtrar por cliente una sola página y presentarla como global.

Lecturas adicionales únicamente con identificadores autorizados obtenidos de la respuesta y cuando sean necesarias:

```json
{"op":"decisionCurrent","request":"00000000-0000-4000-8000-000000000001"}
{"op":"decisionHistory","request":"00000000-0000-4000-8000-000000000001"}
{"op":"sendHistory","id":"00000000-0000-4000-8000-000000000002"}
```

`decisionCurrent` devuelve como máximo un registro, que puede estar vencido. `decisionHistory` devuelve últimas 50; no afirmar historial completo si limitado. `sendHistory`: `LocalSendHistory` con row e history (state, at, reason). Usar `sends.decision` ↔ `records.id`; `sends.row.id` para `sendHistory`; `records.template` ↔ `templateDetail` si hace falta obtener metadatos de la revisión. No enlazar por fecha, texto ni coincidencia de ID externo; no asumir orderId=packId o packId=conversación. No confundir versión de plantilla de la intención con la del borrador. No hacer N+1 masivo: cargar detalles por selección/expansión explícita, usar datos existentes si suficientes. Los UUID de ejemplos son ficticios.

No usar `evaluate`, `decide`, `install`, `decisionPreview`, `templatePreview`, ni `revise` para completar la vista. No consultar automáticamente todas las ventas, no polling continuo, no escrituras. No exponer destinatarios, conversaciones completas, tokens ni PII. No crear enlaces hacia supuestas conversaciones comerciales.

## Estados y vigencia

Clasificación: `engraving` Con grabado; `standard` Estándar; `unknown` Desconocida; `ambiguous` Ambigua. No convertir faltantes en estándar o cero. Identificadores externos y cantidades decimales como cadenas, sin Number; fechas ISO UTC formateadas en America/Mexico_City con zona explícita. Nulos como «No disponible», salvo ausencia confirmada (p. ej. venta conocida sin evaluaciones). Texto plano, nunca HTML ejecutable.

| Decisión | Etiqueta |
|---|---|
| WAITING_PAYMENT | Esperando pago |
| CANCELLED | Venta cancelada |
| NOT_REQUIRED | Sin personalización |
| WAITING_DATA | Información insuficiente |
| WAITING_CONVERSATION | Conversación pendiente |
| MANUAL_REVIEW | Revisión manual |
| ALREADY_REQUESTED | Solicitud previa |
| ALREADY_PROVIDED | Personalización previamente proporcionada |
| DRAFT_READY | Borrador preparado |
| BLOCKED | Bloqueada |
| STALE | Obsoleta |

| Intención | Etiqueta |
|---|---|
| PREPARED | Intención registrada |
| QUEUED | En cola |
| RESERVED | Reservada |
| VALIDATING | Validando |
| SENDING | Transmitiendo |
| ACCEPTED | Aceptada por simulador |
| CONFIRMED | Confirmada en ensayo privado |
| REJECTED | Rechazada |
| UNCERTAIN | Resultado incierto |
| BLOCKED | Bloqueada |
| CANCELLED | Intención cancelada |
| STALE | Obsoleta |
| MANUAL_REVIEW | Estado reservado, si el contrato lo devuelve |

`LocalDecision.draft` nulo al vencer o invalidarse: mostrar «Borrador no disponible» y nunca regenerar texto con la plantilla o con una decisión anterior. Vigencia de cinco minutos es política interna actual; no usarla para inventar fechas o estatus; si existe fecha de expiración explícita, ocultar texto vencido de forma conservadora y reconsultar bajo demanda, nunca modificar estado en backend. Si no hay prueba de vigencia, no etiquetar como vigente. No conservar texto de una revisión anterior tras selección, cambio de contexto o error. La invalidación por v12 no revierte transmisiones. CONFIRMED no equivale a entregado/leído, ACCEPTED no es confirmación final, UNCERTAIN debe advertir bloqueo de reenvíos automáticos. No mostrar botones de envío, reenvío, reactivación, edición de instrucciones o marcado leído.

## Seguridad, carga y errores

Reutilizar helpers del catálogo v11/v12, los tipos de `@lumaes/contracts` (`LocalCatalogCommand`, `LocalCatalogError`, `LocalOrderHistory`, `LocalDecision`, `LocalSendHistory`), origen/host del BFF y sesión F04. No enviar vendedor, conexión, generación ni credenciales; servidor resuelve ámbito. Gate SNAPSHOT / testing privado; preservar `source=contract`, `commercial=false`, `automationAllowed=false` y validar los demás campos de seguridad según contrato efectivo; no añadir campos inventados obligatorios. JSON <=4096 bytes UTF-8. Usar no-store y cancelación/generación de solicitudes; ignorar respuestas tardías al cambiar venta, pestaña, evaluación o intento. No relajar validación de SSR ni BFF. No renderizar módulo en laboratorio ni entorno no autorizado. No cargar datos protegidos anticipadamente desde v08 si la nueva pestaña no se ha seleccionado.

Estados: cargando, vacío (venta conocida, total cero), sin intención, historial no disponible, borrador nulo, respuesta inválida, 400, 401, 403, 404, 409 si efectivamente aplicable, 413, 503 y error de red. 401/403/invariante inválida limpian información protegida y cancelan lecturas; 404 de la venta no equivale a vacío; 404 de subrecurso solo afecta el bloque si sigue autorizado el resto. 503 de personalización no debe fingir ausencia de solicitudes; conservar v08 solo si su consulta independiente sigue válida, sin mostrar datos v13 obsoletos. Reintentar lectura explícita, nunca escritura. En una actualización general, no hacer lecturas duplicadas ni perder contexto/filtros de retorno. Describir claramente qué errores fueron reales vs unitarios.

## Validación en testing y entregables

Reutilizar `lumaui102`, `lumareg102`, 14 migraciones, scripts `frontend-testing.ps1`, conservar `.local/lumaui102/backup-pre-f115.dump`. No actualizar entorno habitual ni modificar backend/infraestructura. Los perfiles normal y exceptions reportan 54 ventas; los IDs de siete muestras cambian por generación para preservar claves durables; localizarlos por consultas autorizadas de diagnóstico (`sendPage`, `decisionReview`) y datos reales de seed en las pruebas, no hardcodear IDs para la UI. Perfil empty implica sin ventas (no confundir con venta conocida sin evaluación). Para mostrar esta última usar una venta válida no evaluada del perfil normal. Para observar borrador fresco, seguir el seed explícito autorizado; no ampliar la ventana de vigencia ni insertar datos directos eludiendo dominio. En fixtures de ejemplo existen confirmación, incertidumbre, rechazo e intención PREPARED; no inventar casos no disponibles.

Probar realmente mediante Chromium/BFF sin interceptación, cuando existan datos: venta sin evaluación, paquete compartido, múltiples evaluaciones, decisión vigente y vencida, historial de decisiones, intención PREPARED/CONFIRMED/UNCERTAIN/REJECTED, pago pendiente, revisión/bloqueo, paginación o límite (si el dataset no permite varias páginas, probar componente unitario y documentar limitación), fechas/cantidades grandes, recarga, regreso v07 con filtros, v08 y v04/v11/v12 intactos, perfiles normal/empty/exceptions, 401/403/corte/503 real y recuperación, acceso host no autorizado SSR y BFF. Comprobar ausencia de polling y de operaciones de escritura en red; comparar conteos/estados de CatalogEvaluation, DecisionRecord, SendIntent, SendKey, SendAudit y proveedor privado/WireMock antes/después de lecturas, excluyendo cambios provocados por seed o expiración natural (distinguir efectos y documentar). No ejecutar envíos para obtener capturas. Ejecutar build/typecheck/lint, suite final >=558 más nuevas pruebas, 79 escenarios históricos; no sumar ejecuciones parciales.

Entregar `docs/ui-reference/v13-detalle-solicitudes-personalizacion/entrega-frontend/resumen.md` y capturas representativas; actualizar `docs/ui-reference/README.md`. ZIP `docs/ui-reference/intercambio/v13-detalle-solicitudes-personalizacion-entrega.zip` con referencias, README, informe y capturas saneadas. Reportar archivos, pruebas, evidencias, limitaciones, diferencias visuales, estado de Docker, restaurar normal explícitamente y detener testing conservando volúmenes. No commits, tags, push, reset, clean, limpieza global, cambios DNS/Guacamole/rem.lumaes.store, tráfico real ni v14/F12. Si algún contrato o fixture bloquea un criterio, reportar sin cambiar backend.

## Sobre la referencia

HTML autónomo con ejemplos ilustrativos y selector de escenarios, pestañas, paginación demostrativa, historial expandible y tema. No conectada a API. La referencia utiliza datos inventados para mostrar distribución y estados; no son la respuesta de un pedido real ni del seed. PNG de 1920×1080 renderizado desde el HTML. No copiar datos ni controles de demostración a producción. Se verificaron en Chromium los escenarios borrador vigente/nulo, incertidumbre, vacío, 503/401, paginación, pestañas, tema y ausencia de desbordamiento horizontal en los cinco anchos. La prueba cargó el HTML como contenido (no se navegó a file:// debido a política del navegador). La implementación efectiva y pruebas BFF corresponden a Antigravity.
