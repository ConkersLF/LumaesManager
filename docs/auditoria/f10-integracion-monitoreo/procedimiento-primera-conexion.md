# Propuesta futura para F10.2 · No ejecutada

Cada etapa requiere autorización documentada del propietario. Las cuatro permanecen bloqueadas. No iniciar etapas posteriores por haber completado una anterior.

|Etapa|Permiso y límite propuesto|Aceptación y evidencia|Interrupción y rollback|
|---|---|---|---|
|1. Preparación|Sin cuenta ni tráfico comercial|Aprobación de la aplicación, permisos MLM, dominios y redirect, TLS, controles de salida, gestor de claves, restauración y redacción comprobados. Acta sin secretos|Suspender ante discrepancia. Retirar cambios de preparación y mantener bloqueo SQL|
|2. Identidad|Un negocio, una aplicación y un vendedor expresos. Un alta, OAuth y solo users/me|Consentimiento, sitio e ID coincidentes, cifrado verificado y auditoría de versión. Ninguna venta|Cortar ante diferencia, incertidumbre o fuga. Revocar, desvincular y bloquear generación. No repetir canje incierto|
|3. Lectura limitada|Nuevo permiso para hasta cinco órdenes elegidas y una ventana supervisada de 15 minutos|Proyecciones y pertenencia correctas. Registrar recuentos, latencias, cuotas y errores sin datos privados|Suspender ante 401, 403, 429, cruces o cambios de estado. Retirar lectura de ventas y aislar resultados|
|4. Monitoreo|Autorización adicional para una ventana de 24 h, una página por turno y reconciliación limitada. Entrada solo tras validar origen|Comprobar cuotas, ausencia de efectos, alertas, recuperación, latencias, reserva, desduplicación y corte. Registrar aprobación independiente del receptor|Detener entrada y calendario, bloquear concesiones, preservar obligaciones y volver a identidad o revocar según riesgo|

Los límites son propuestas, no cuotas del proveedor. No habilitar mensajería automática, cambios comerciales, operaciones financieras ni personalización.
