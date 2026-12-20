# F10.2B.3B.2A · Pruebas negativas

En comercial-environment se probaron permisos incompletos, tipos incorrectos, desconocidos, controles, caracteres válidos pero no reconocidos, fallo de refresh, identidad y caducidad. Con respuesta incompatible se exigió rechazo sin guardado, sin users_me y segundo finish fallido. Se mantuvieron pruebas de vinculación del token y del destino.

Se rechazaron rutas de pedidos, búsqueda, artículos, envíos, mensajes, missed_feeds y agentes F13 con GET, POST, PUT y DELETE. La renovación sigue denegada. Solo están autorizados el canje authorization_code y GET de identidad vinculado. No se activaron trabajos comerciales.

Diez variantes de conciliación con mediadores encadenados — éxito, 403, timeout, fallo interno, base indisponible antes de reservar, error de INSERT posterior con fallback, ventana cerrada, STOP, intento 2 y carrera con correlación repetida. Se contaron por separado invocaciones al transporte, reservas, observaciones internas y externas.

Además se ejecutó consume_egress_call en PostgreSQL sintético. Bloqueó PREPARACION, identidad prematura, renovación, ventana cerrada y STOP (revertido en transacción de prueba). De 12 solicitudes concurrentes por operación admitió una y rechazó 11 para cada una. No se transmitieron esas carreras a ningún proveedor.
