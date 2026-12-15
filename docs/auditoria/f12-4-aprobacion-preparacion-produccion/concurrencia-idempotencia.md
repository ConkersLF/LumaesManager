# F12.4 · concurrencia idempotencia

Se reutiliza pg_advisory_xact_lock por ámbito, las comprobaciones de sesión y conexión y FOR SHARE sobre la venta. El cálculo, validación del estado y alta del evento ocurren en la misma transacción. La versión de trabajo es global por compra. Una operación nueva debe coincidir con expected y fingerprint. Dos acciones distintas en la misma versión no se fusionan.

Una repetición con igual request, actor y cuerpo obtiene el recibo original y replay verdadero. Si se cambia el cuerpo se rechaza. El recibo histórico no constituye permiso vigente. Los eventos se ordenan por versión y no pueden modificarse por el rol de aplicación.

| Carrera | Ciclos | Confirmadas | Conflictos | Repeticiones |
| --- | ---: | ---: | ---: | ---: |
| Aprobación y corrección | 15 | 22 | 8 | 0 |
| Liberación y cancelación | 15 | 15 | 15 | 0 |
| Inicio y corrección | 14 | 21 | 7 | 0 |
| Dos acciones en una unidad | 14 | 14 | 14 | 0 |
| Lotes equivalentes | 14 | 14 | 0 | 14 |
| Incidencia y verificación | 14 | 14 | 14 | 0 |
| Reposición y cierre | 14 | 14 | 14 | 0 |
| Total | 100 | 114 | 72 | 14 |

Se lanzaron 200 operaciones en PostgreSQL real privado. Los conteos incluyen ediciones y cancelaciones sintéticas. Se observaron 21 aprobaciones obsoletas al finalizar sus ciclos. Ninguna se mantuvo aprobada indebidamente en los casos comprobados. Se verificaron conflictos 409, suma de estados, versión final y ausencia de cierre incorrecto. Cero duplicaciones físicas, pérdidas observadas, errores inesperados u operaciones comerciales. Dos participantes de una misma sesión. El resultado finito no garantiza todos los órdenes de ejecución.

