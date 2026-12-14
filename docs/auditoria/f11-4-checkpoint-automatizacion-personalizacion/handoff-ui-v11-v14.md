# F11.4 · handoff ui v11 v14

Contrato compartido actual de testing mediante POST /api/admin/catalog. Contexto resuelto por el servidor. No permitir identidad inyectada, reenvío o reactivación. Mantener visible la condición sintética.

## v11 · Productos y reglas

Hay soporte para consulta y revisión en testing. list devuelve products con publicación, variante, SKU, versión, resolved y estado active, inherited, inactive, conflict o unconfigured. history dentro de list contiene revisiones y additional, instrucciones y referencia de plantilla. Usar preview para comprobar y revise con versión esperada y motivo. Mostrar pendientes, conflictos y clasificaciones sin degradar unknown o ambiguous a standard. install es de simulación. La operación history independiente recupera una evaluación por request.

## v12 · Plantillas

Bloqueada. Solo hay referencias de regla, versión en decisiones y borrador vigente. DecisionTemplate es persistencia interna. Falta una consulta autorizada de lista y detalle con propósito, texto, variables, límite, versión, vigencia y actor. Antes de edición se necesitan validación, permisos, versiones inmutables, control optimista, aprobación, auditoría e invalidación de borradores. No encargar editor.

## v13 · Pedidos

Soporte parcial. Con un request ya verificado usar history, decisionCurrent y decisionHistory para clasificaciones, motivos y borradores. sendSummary muestra como máximo 50 filas con request e id de intención y sendHistory requiere id. El detalle de venta no garantiza request. Para ventas anteriores falta una búsqueda de lectura en servidor por venta y ámbito que devuelva las evaluaciones e intenciones asociadas, con control de generación y paginación. No crear una evaluación para simular una consulta ni inferir la relación por fecha.

## v14 · Monitoreo

Disponibles sendSummary, sendHistory y decisionReview. Mostrar grupos pendientes, confirmaciones ficticias, rechazos, incertidumbre, bloqueos, oldestMs, latest y duplicates. Separar actividad histórica de disponibilidad. consumer e interlock permanecen unknown sin señales verificables. Faltan latidos durables y consulta paginada para históricos completos.
