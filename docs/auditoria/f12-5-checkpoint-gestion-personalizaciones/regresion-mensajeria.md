# F12.5 · regresion mensajeria

F113 V repitió 100 ciclos con 200 consumidores, 100 trabajos persistidos, recibidos y confirmados por el proveedor privado, sin duplicados, reintentos, errores ni inciertos en ese ensayo. Los casos específicos de resultados inciertos conservan el bloqueo. No se reutilizaron cuentas reales.

F121 E registró 200 avisos, 100 únicos, 100 duplicados, 100 mensajes persistidos y correlacionados, cero ambiguos, pendientes, errores, marcados o escrituras remotas. Los dos controles SQL de private-flow.ts consultan ReplySource antes de continuar. La resolución de trabajo local no retira esas filas.

La prueba adicional de seis resoluciones comparó antes y después los recuentos DecisionRecord, SendIntent, SendKey, SendAudit y llamadas al proveedor privado a través de captura, evaluación, revisión, aprobación y cierre. Sin aumentos. Se conservó el mensaje correlacionado. Las comparaciones por recuento complementan la inspección de flujos, no prueban igualdad byte a byte de todos los registros.

