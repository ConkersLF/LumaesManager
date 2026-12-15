# F12.6 · estados proyeccion

Prioridad descendente de category en board.ts

1. CANCELLED por venta cancelada. SUSPENDED cuando la liberación perdió vigencia. INCIDENT por incidencia efectiva. COMPLETED tras FINISH.
2. ENGRAVING por IN_PROGRESS. QUALITY si hay grabadas pendientes o todas verificadas pendientes de cierre. PREPARING con preparadas o verificadas parciales. RELEASED para la liberación restante. APPROVED si existe autorización previa vigente.
3. REVIEW ante incertidumbre, avisos pendientes, decisiones negativas, evaluación obsoleta, conflicto o archivos pendientes. STANDARD si no hay unidades elegibles conocidas y la clasificación es estándar. Revisar también pagos, planes obsoletos y requisitos faltantes para planes existentes.
4. WAITING sin asignaciones. PARTIAL con cobertura parcial. READY sólo con suficiencia guardada vigente. UNKNOWN si falta evidencia de suficiencia. INCOMPLETE cuando hay cobertura completa e insuficiencia conocida.

status, approval, stage, assessment y reasons se presentan por separado. physical conserva el último estado físico. effective aplica cancelación y suspensión. La prioridad de una categoría no borra indicadores simultáneos. INCIDENT puede coexistir con otras piezas IN_PROGRESS.

