# Barreras inmediatamente anteriores a la transmisión

1. Comprobar ambiente, permiso ficticio, archivo de corte, sesión activa, pertenencia al negocio, rol, conexión, generación, autorización y permisos.
2. Comparar id y propietario temporal del trabajo con el registro SQL. Sólo una transición de QUEUED a RESERVED puede ganar. Un trabajo vencido no adquiere autoridad.
3. Leer la decisión vigente. Si está invalidada, comprobar cancelación y finalizar sin transmisión. Releer ventas y conversación, comparar el grupo, la huella de ruta y la cobertura.
4. Ejecutar decisionPreview sobre la evaluación original. El motor F11.2 contrasta pago, cancelación, clasificación F11.1, variantes, cantidades, reglas, solicitud previa y plantilla. Se exige el mismo texto y versión. El contenido no viaja en Redis.
5. Confirmar SENDING con una única escritura condicional, reserva no vencida, cero intentos anteriores y decisión vigente. Volver a comprobar titular, autorización, generación, tiempo, versión de reserva y texto antes de abrir el socket. Si ya se perdió la capacidad de distinguir transmisión de interrupción, conservar UNCERTAIN.

No existe transacción distribuida entre la última observación y el canal. La operación no puede retirar una aceptación externa. La ventana residual debe revisarse de nuevo ante cualquier propuesta de activación real.
