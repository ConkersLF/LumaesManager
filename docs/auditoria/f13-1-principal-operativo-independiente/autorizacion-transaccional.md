# F13.1 · autorizacion transaccional

Orden único de bloqueos en PostgreSQL para el único principal de pruebas. Primero pg_advisory_xact_lock(131,1), después filas de principal y concesión FOR UPDATE, finalmente conexión FOR SHARE. El primer bloqueo también protege el alta concurrente cuando aún no existe fila. La unicidad parcial impide dos concesiones abiertas incluso con solicitudes equivalentes.

La reserva dura 30 segundos. El job solo puede recuperarse con otra instancia tras expirar y bajo la misma concesión. La confirmación exige coincidencia de instancia, trabajo, concesión y lease. El recuento, transición, auditoría y revalidación final comparten transacción. Este diseño prioriza seguridad sobre paralelismo de alto volumen. No se mantiene un bloqueo durante una transmisión de red.

