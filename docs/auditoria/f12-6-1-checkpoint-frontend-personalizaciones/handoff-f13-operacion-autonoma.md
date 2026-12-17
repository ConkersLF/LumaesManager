# F12.6.1 · handoff f13 operacion autonoma

Punto de partida privado. Existen recepción durable, Redis y BullMQ, decisiones e intenciones deduplicadas, barrera de respuestas, registros de producción, custodia local y un ensayo de recuperación. Falta validar funcionamiento autónomo sin sesión, recuperación distribuida, operación prolongada y supervisión permanente. Propuesta sin implementar.

| Fase | Dependencia y condición de avance |
|---|---|
|13.1|Principal limitado por vendedor y generación. Demostrar revocación antes de admitir trabajos|
|13.2|Con ese principal, despachar ventas desde recepción durable, consumir, sincronizar y reconciliar obligaciones perdidas|
|13.3|Usar evidencia de venta y reglas para decidir, crear intenciones, deduplicar y revalidar. Retener inciertos sin reenvío ciego|
|13.4|Relacionar notificaciones entrantes, cursor y páginas. Recuperar huecos y desviar ambiguos a revisión. Exigir esta barrera antes de habilitar envíos|
|13.5|Simular caída de proceso, Redis y PostgreSQL. Recuperar leases y reservas al reiniciar sin dos propietarios activos entre hosts|
|13.6|Separar datos y claves en custodia permanente. Rotar, respaldar automáticamente y verificar restauraciones periódicas antes de uso real|
|13.7|Latidos durables, disponibilidad, errores, pendientes e inciertos. Verificar alertas e interruptor autoritativo|
|13.8|Tras recuperación y alertas, carga sostenida de 24, 48 y 72 horas con fallos controlados|
|13.9|Repetir regresión, reconstrucción y auditoría. Condicionar el checkpoint a evidencia de integridad|

Las etapas de recuperación y supervisión son requisitos previos a cualquier operación continua fuera del laboratorio.

