# Cobertura temporal y paginación

Se reprodujo el falso positivo calculando el inicio como ahora menos 172800000 ms y repitiendo la comparación 40 ms después. El inicio ya era anterior al corte móvil aunque la ventana original durase exactamente 48 horas. operations.ts propaga el instante de planificación y sales.ts lo captura antes de la consulta si falta. Se comparan duración, antigüedad al iniciar y separación con el final previo.

Los casos de 48 horas menos 1 ms, exactamente 48 horas y 48 horas más 1 ms, con demora de 30 ms y reconstrucción de Sales, dieron respectivamente sin hueco, sin hueco y hueco persistente. También se probaron solapamiento, discontinuidad y antigüedad. La transacción guarda avisos antes de avanzar el cursor. El ensayo previo de duplicación y conciliación se mantiene.

complete describe el agotamiento de las páginas. gap indica que queda cobertura sin acreditar. Pueden coexistir si falta historia. No borrar un hueco porque llegue una página reciente. Conciliar por intervalos y órdenes autorizadas, contrastar persistencia y efectos, dejar constancia de discrepancias y exigir revisión antes de darlo por cerrado. No hay borrado automático del indicador por conciliación.

La [guía de notificaciones](https://developers.mercadolibre.com.mx/en_us/tools/products-receive-notifications) describe la recuperación de entregas fallidas. Las 48 horas son un presupuesto interno conservador. No quedó acreditada una garantía contractual de retención o exhaustividad. Confirmar cobertura y paginación reales antes del monitoreo, sin condicionar la consulta puntual.
