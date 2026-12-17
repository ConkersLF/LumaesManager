# F13.1 · handoff f13 3 f13 4

F13.3 deberá separar lectura del catálogo, evaluación y creación de DecisionRecord de la capacidad de transmitir. Validar reglas, evidencia y ámbito al preparar SendIntent. Reutilizar SendKey, revisar el resultado previo y revalidar concesión, interruptor y respuesta entrante inmediatamente antes de cualquier transmisión autorizada. Una pérdida de confirmación conserva UNCERTAIN y exige revisión. La transacción SQL no hace atómica la red.

F13.4 deberá recibir notificaciones de respuesta, recuperar páginas y huecos con cursor durable y correlacionar ReplySource y BuyerReply por vendedor y generación. Mantener revisión humana ante ambigüedad, sin marcar leído. Una recepción detenida, con huecos o sin evidencia vigente debe bloquear el envío.

Antes de cualquier mensajería autónoma se exige demostrar la barrera de recepción y la resolución segura de carreras. El cierre futuro de F13.3 no activa transmisiones. F10.2B y la aprobación y autorización de Mercado Libre siguen siendo puertas independientes.

