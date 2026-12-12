# De venta a instrucciones de grabado

## Solicitud automática de personalización

En el laboratorio, POST /lab/events registra la venta y la encola. El worker consulta la venta, las reglas instruction por SKU del catálogo ficticio, elegibilidad e historial. Agrupa cantidades por SKU y variante. Reserva el único envío en PostgreSQL antes de llamar a WireMock. Un reinicio durante el envío deja la entrega incierta para revisión. Las pruebas técnicas de protocolo conservan su modo de diagnóstico.


## Actualización vigente · Fase 3

El laboratorio de F3 reproduce accepted-lost y not-accepted para probar la observación técnica previa a una conciliación. Ambos devuelven error en el cliente. El historial sintético registra el primer caso y queda vacío en el segundo. Las reglas comerciales y los reenvíos automáticos siguen pendientes.

1. Recibir aviso, validar tamaño, cuenta, tema y referencia; asignar correlación. En una transacción guardar evento y outbox. Contestar después del commit. Si la BD falla, devolver error para recuperación por reentrega o conciliación.
2. Relay en el worker reclama filas por lotes con lease y SKIP LOCKED; publica identificador en BullMQ. El consumidor idempotente relee PostgreSQL. Si cae el relay después de publicar, se admite reentrega. Conservar trabajo pendiente hasta acuse durable de procesamiento; barrido de trabajos sin acuse reconstruye cola tras pérdida de Redis.
3. Consultar venta vigente y pago. Serializar por pedido, comprobar versión o releer cuando el orden sea incierto. Cancelada: invalidar tareas y reservas; impaga: esperar. Clasificar todas las líneas, separar estándar, personalizada y desconocida.
4. Evaluar reglas habilitadas por prioridad determinista, por evento y publicación; empate incompatible o mapeo incierto pasa a revisión. Congelar versión y parámetros. Modo simulación registra la decisión. Comprobar cuenta, destino, pago, cancelación, elegibilidad reciente, motivo, ventana, cupo, formato y pausa general.
5. Seleccionar plantilla permitida, agrupar líneas pertinentes dentro de la conversación, persistir intención única por cuenta, ámbito de contacto y propósito/episodio. Cambiar regla o texto no genera un nuevo episodio. Separar deduplicación del aviso e idempotencia comercial. Un aviso sin ID fiable provoca relectura sin suprimir cambios legítimos.
6. Reclamar intención con cambio condicional y lease. Antes del efecto volver a comprobar pausa, condiciones y estado actual. Marcar en curso antes de salir de la BD. Si se activa la pausa, registrar los envíos ya en vuelo. Adaptador emite una sola solicitud por intento; desactivar reintento HTTP implícito.
7. Confirmación con evidencia remota: guardar referencia, resultado y tarea de seguimiento en una transacción. Rechazo definitivo: bloquear, auditar motivo y mostrar al operador. Timeout, caída en curso o respuesta insuficiente: marcar **resultado incierto**; consultar historial autorizado y correlacionar cuenta, hilo, identificador y evidencia disponible.
8. Si se encuentra el envío, confirmar. Si existe evidencia suficiente de ausencia, reevaluar permisos, intención y presupuesto antes de reintentar. Historial incompleto, retraso de visibilidad o coincidencia dudosa: revisión manual. La reentrega interna no garantiza envío externo exactamente una vez.
9. En seguimiento comprobar si ya hay respuesta, cancelación o vencimiento. Crear alerta interna; un segundo contacto requiere finalidad autorizada independiente. Vincular mensaje a partida, actualizar revisión de grabado y obtener conformidad cuando proceda. Solo liberar una revisión lista a producción. Una corrección invalida su confirmación previa.

## Operación
Estados de intención: preparada → en curso → confirmada / bloqueada / incierta. Incierta → confirmada / revisión / preparada con ausencia demostrada. Pausa y resolución manual requieren permiso, motivo y auditoría. Límites iniciales propuestos para lecturas: 5 intentos con backoff desde 2 s hasta 5 min y jitter; superar presupuesto genera tarea de intervención. Diferenciar reloj del canal, recepción local, pago y despacho. Indicadores: compra a primer contacto autorizado, contacto a respuesta, excepciones abiertas y pedidos próximos a vencer.
