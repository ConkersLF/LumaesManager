# F12.4 · cantidades avance

workStatus devuelve summary.acquired como cadena o null, eligible, assigned y complete de F12.3. approved y released cuentan la autorización efectiva. states contiene un único estado efectivo por ordinal de la liberación actual. La suma corresponde a la cantidad de esa liberación, que puede diferir de la venta actual si cambió y quedó suspendida.

PENDING, PREPARED, IN_PROGRESS, ENGRAVED, QUALITY_APPROVED, INCIDENT, SUSPENDED y CANCELLED son excluyentes. attempts comienza con un intento asignado por unidad liberada. additionalAttempts e incidents son acumulativos de esa liberación y no deben sumarse a las piezas comerciales. Antes de liberar no hay intentos. La paginación de líneas no reduce los totales.

