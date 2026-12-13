# Obligación y entrega

SalesNotice reúne evento y obligación en una fila. El acuse interno espera el commit SQL sin depender de Redis. reserve toma por defecto 20 filas vencidas del ámbito con FOR UPDATE SKIP LOCKED, genera propietario y asigna 30 segundos. LEASED incluye la espera en cola. Si el proceso se interrumpe antes o después de publicar, se vuelve a reservar al vencer.

dispatch publica solo id y owner, con ID de trabajo derivado de ambos. El consumidor relee, comprueba generación, identidad y permiso, consulta por método tipado y confirma solo si conserva una reserva vigente. Los errores reintentables liberan la fila con demora exponencial de hasta 60 segundos y fallo terminal desde el sexto intento fallido. Una pérdida sin confirmación se recupera por vencimiento. Las filas de ámbitos retirados necesitan supervisión y cierre operativo, nunca reasignación.

DONE confirma la observación, REVIEW indica conflicto o tópico sin proyector, STALE invalida generación y FAILED exige intervención. No hay transacción distribuida ni garantía absoluta de entrega única. Se requiere un despachador periódico y consumidores supervisados antes de operar.
