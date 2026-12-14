# F11.5 · inventario contratos

Todas las filas usan el BFF POST /api/admin/catalog y Fastify POST /admin/catalog. Solo propietario F04 con ámbito autorizado y gate SNAPSHOT en testing. Las operaciones heredadas de instalación, evaluación y decisión tienen efectos locales y no deben asociarse a una navegación de lectura.

| Operación | Parámetros | Resultado y uso | Límite |
|---|---|---|---|
| install | ninguno | installed, carga inicial F11.1 | solo simulación, sin reemplazo |
| list | ninguno | products, history, conflicts, pending v11 | completo sin paginar |
| catalogPage | búsqueda, clasificación, configuración, orden, página | LocalProducts v11 | hasta 50 productos |
| preview | item, quantity, variation y sku opcionales | line v11 | no persiste |
| revise | product, request, expected, reason, kind, active y opciones de regla | id y version v11 | slot 1 o 2, sin sobrescritura |
| evaluate | orders y request | evaluación persistida | 1 a 50 ventas, simulación |
| history | request | evaluación guardada v13 | solo ámbito activo |
| decisionPreview | request | state, reason, draft y templateVersion | sin persistencia de decisión |
| decide | request | LocalDecision | persiste o reutiliza, simulación |
| decisionCurrent | request | records v13 | máximo una, puede estar vencida |
| decisionHistory | request | records v13 | últimas 50 |
| decisionReview | reason y página opcionales | records v14 | solo vigentes bloqueadas o en revisión |
| sendSummary | ninguno | grupos, actividad, rows v14 | últimas 50 filas |
| sendHistory | id intención | row e history v13/14 | sin destinatario |
| sendPage | filtros y página | LocalMonitoring v14 | conjunto filtrado |
| orderPersonalization | sale y página | LocalOrderHistory v13 | evaluación por solicitud |
| templateList | página | LocalTemplates v12 | última por serie |
| templateDetail | id versión | row, history, current, head v12 | serie autorizada |
| templateCreate | name, body, ceiling, expected, reason | id, head, affected v12 | inactiva |
| templateRevise | como create más id | nueva versión v12 | solo última revisión |
| templateActivate | id, expected, reason | nueva versión v12 | una selección por ámbito |
| templateDeactivate | id, expected, reason | nueva versión v12 | solo activa |
| templatePreview | id, lines | LocalPreview v12 | 1 a 20 líneas |

Las operaciones comerciales permanecen sin habilitar. Consultar los cuatro handoffs para los tipos y errores comunes.
