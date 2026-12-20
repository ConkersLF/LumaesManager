# F10.2B.3B.3A · Pruebas negativas

- Vitest comprobó familias ML, administración, Mercado Pago, otra unidad, permiso inventado, URN fuera de gramática y material opaco. Cada variante se cruzó con once rutas de operación y cuatro métodos, sin apertura de permisos. Continúa bloqueada la renovación. Se conservaron pruebas de ausencia de offline_access, controles y longitud.
- Se interceptó console.warn para comprobar que ni el valor inyectado ni el material de prueba llegaron al diagnóstico. Se verificó orden independiente, longitud 375, HMAC, vencimiento, cambio de generación, flujo y llave, adulteración y separación AAD.
- El coordinador rechazó identidad distinta o vacía. Ante 401, 403, 429, timeout, STOP durante validación o escritura fallida no obtuvo custodia válida. Se probaron expiración inválida, doble confirmación y sesión ajena.
- Ocho controles en la imagen sin red comprobaron URN no acreditada, Mercado Pago, expiración, vendedor distinto, ventana distinta, generación obsoleta, token de acceso arbitrario y caso válido.
- PostgreSQL confirmó denegación de SELECT de tokens y scope a panel, intake, audit y egress_mediator. Se comprobó que una fila rechazada no puede retomar el canje. No hay token diagnóstico, ruta F13 ni función de reanudación que pueda consumirlo. No se simula una credencial inexistente.
- Concurrencia real en PostgreSQL del laboratorio — una de 12 reservas admitida por operación y 11 denegadas. STOP confirmado antes de una reserva en espera produjo stop_active. Cierre y PREPARACION bloquearon consumos.
