# F11.5 · contrato monitoreo automatizaciones

sendSummary y sendHistory se mantienen. sendPage agrupa en PostgreSQL todas las intenciones del filtro y calcula el estado pendiente más antiguo mediante el mínimo de creación por estado. Los contadores no se obtienen de las filas visibles. Las lecturas se realizan en ReadCommitted y una transición concurrente puede aparecer entre consultas. El último error describe el estado actual registrado y no un registro exhaustivo de errores resueltos.

decisionReview sin opciones conserva la muestra anterior. Con page, size o reason aplica el filtro al conjunto de decisiones vigentes y devuelve total. Las señales de consumidor y corte permanecen unknown. No hay disponibilidad instantánea acreditada. Ver el handoff v14 para filtros y fechas.
