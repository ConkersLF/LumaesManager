# Exclusión y recuperación

Dos procesos pueden leer la misma fila. La condición de UPDATE exige identidad, estado CONNECTED, vencimiento de revisión y versión. Solo quien confirma REFRESHING con UUID propio puede continuar. No se mantiene abierta una transacción durante HTTP. El commit final exige ID, versión, estado e intento. La reserva no depende de un lease Redis ni se reasigna por expiración.

Un intento con más de 30 segundos pasa a REFRESH_UNCERTAIN mediante comparación del intento. Este umbral excede el timeout y deja margen para operaciones locales. Incluso una caída previa al envío se trata conservadoramente. Si falla PostgreSQL después del intercambio se intenta registrar persistence. Si no está disponible, la reserva ya confirmada permite recuperar al volver. Si el commit sí ocurrió, el intento antiguo ya no coincide.

La reautorización cambia generación y versión. La vinculación del state incluye la generación observada y el receptor vuelve a comprobarla en transacción serializable. La desvinculación incrementa versión, reemplaza generación y limpia intento y sobres. Ninguna respuesta posterior de esa versión puede reinstalarlos. Un envío ya iniciado no se puede cancelar de forma distribuida.

No existe una transacción entre base y proveedor ni una garantía global de ejecución exactamente una vez. La seguridad presupone un primario consistente y durable. Ante restauración, pérdida de WAL, failover con datos atrasados o divergencia de relojes, inmovilizar las credenciales afectadas y revisar o reautorizar antes de arrancar consumidores.
