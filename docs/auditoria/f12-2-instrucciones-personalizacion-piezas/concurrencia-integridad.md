# F12.2 · concurrencia integridad

catalog serializa por scope con pg_advisory_xact_lock. Tras el bloqueo revalida la sesión y conexión. Se bloquea la venta FOR SHARE siguiendo la proyección F09. Se releen la última versión, catálogo y evaluación dentro de la misma transacción. La pareja línea y versión es única y la anterior debe existir. El rol de aplicación solo puede seleccionar e insertar en las tablas nuevas.

PostgreSQL valida límites de cantidades y cadena histórica. Los intervalos están cifrados y se validan en la API antes de insertar. El ensayo Q compara el ganador y la lectura efectiva tras cada carrera de dos peticiones con la misma sesión de testing. No simula dos cuentas de propietario independientes.

