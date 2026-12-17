# F13.1 · resolucion autoritativa

executeOperational recibe el cliente del mediador, cuerpo y firma. Verifica modo de testing, destino, identidad, capacidad, ámbito, versión, conexión y reloj PostgreSQL en cada fase. Bloquea la fila de la conexión sin seleccionar sus credenciales. Rechaza datos adicionales o firmas inválidas. Una reserva solo afecta al registro de prueba. La confirmación realiza un recuento en el ámbito y devuelve el resultado si la transacción termina correctamente.

No se consulta una caché de permisos. Estado no verificable devuelve UNAVAILABLE sin efecto confirmado. La pérdida de la respuesta tras COMMIT deberá resolverse por consulta del recibo antes de reintentar. El mediador no devuelve datos administrativos ni admite callbacks arbitrarios.

