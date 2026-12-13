# F08 · alcance comprobado

Se ejecutaron las 48 pruebas de market.test.ts. Se comprobó preparación de rutas HTTPS fijas, Bearer en cabecera, rechazo de inyección de transporte, parámetros malformados, redirección, cuotas, límites, cancelación, reintentos y errores. Se verificaron identificadores y decimales desde el JSON, respuestas parciales y estados desconocidos.

Las pruebas verificaron vendedor, sitio, negocio ajeno, ambiente, permisos y vínculos de recursos. Una comprobación adicional del módulo compilado rechazó con identity una notificación de otra aplicación. Se validó cifrado, caducidad, renovación coordinada y cierre ante clave inválida. Se comprobó rechazo de conversión a comercial. PostgreSQL confirmó market_disabled validado con condición kind = contract y cero conexiones fuera de contract/testing.

Se ensayaron missed_feeds y las consultas de conversación con mark_as_read=false. Se comprobó automationAllowed=false. Solo hay GET de recursos y planes POST de OAuth controlados. No se siguieron enlaces de respuestas.

La inspección de código confirmó que no hay registro de rutas del módulo en la API ni implementación de sockets en el cliente. El selector exige transporte registrado en memoria y método aprobado, con guardas de testing y simulación. No se intentó conectar con los dominios comerciales. La comprobación cubre el módulo F08 y el despliegue probado. No certifica la compatibilidad de datos, permisos ni ausencia de marcado de un proveedor real.
