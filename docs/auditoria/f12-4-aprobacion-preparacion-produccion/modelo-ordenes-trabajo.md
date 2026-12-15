# F12.4 · modelo ordenes trabajo

WorkEvent es un diario por ámbito y venta. APPROVE constituye la evidencia administrativa y RELEASE la cabecera lógica de trabajo, vinculada al id de aprobación. details.lines contiene los ids de líneas y revisiones, cantidades, versiones de requisitos y avisos asociados. Las operaciones siguientes indican release, line, instrucciones y rangos. La versión de venta se conserva en revision.

No se insertan diez mil filas para liberar una línea homogénea. Se reconstruye en memoria una unidad por ordinal de la liberación actual. El intento físico se identifica mediante liberación, línea, ordinal y número de intento. Una nueva liberación abre una serie separada y mantiene la anterior en el diario.

