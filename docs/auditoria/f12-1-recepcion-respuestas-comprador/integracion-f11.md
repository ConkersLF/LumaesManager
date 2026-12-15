# F12.1 · integracion f11

El registro durable de una nueva obligación toma el bloqueo de catálogo del ámbito e invalida borradores activos del paquete. F11.2 consulta ReplySource por tenant y pack y devuelve MANUAL_REVIEW con incoming_review incluso ante una obligación pendiente. La cancelación tiene precedencia. No se genera un borrador de reemplazo ni se deduce ALREADY_PROVIDED.

En PrivateFlow se añade una exclusión SQL antes de SENDING y en la última consulta de vigencia anterior al socket. Una llegada anterior al armado se probó con el hook beforeArm. El intento quedó en cero y no creció el número de llamadas privadas. No es posible retirar con esta lógica una aceptación ya realizada ni convertir la lectura SQL y el socket en una única operación atómica. Se conserva la incertidumbre y la deduplicación de salida.

El bloqueo entre generaciones solo usa existencia de antecedentes del mismo ámbito comercial y paquete. No se exponen por ello mensajes de la generación anterior. No hay liberación automática en F12.1. La revisión de cobertura y suficiencia se reserva a una fase posterior.
