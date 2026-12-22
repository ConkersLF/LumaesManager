# Pruebas negativas

Cobertura de los 18 casos del encargo en siete recorridos, con comprobaciones compartidas. No sumar los 18 como pruebas Vitest independientes.

| Casos | Recorrido | Evidencia |
|---|---|---|
| 1, 3–7 | None | Latencia de custodia de 26 s, error tras el plazo, IDs intactos, apertura y detención denegadas, reconsulta posterior |
| 2 | None | Segundo cierre con persistencia durante el sondeo |
| 8–9 | Operators | Primer cierre en otro proceso. Segundo cierre, apertura y EgressDown recibieron ADMIN_TRANSITION_BUSY |
| 10 | None | Fila de rechazo determinístico inyectada en SQL y cierre permitido |
| 11–13 | None | Varias ventanas en una generación, held anterior, reserva sin resultado y después uncertain. La consulta histórica ocultó la incidencia |
| 14 | None | PostgreSQL detenido, EgressDown falló y se conservaron IDs |
| 15 | api | Contenedor API terminado tras admitir GET. Estado exchanging y bloqueo |
| 16 | egress | Mediador terminado en vuelo. Estado uncertain y bloqueo |
| 17–18 | Stop | STOP administrativo concurrente, generación 2 detenida y cero credenciales tras la persistencia tardía |

Expiry adelantó el vencimiento SQL tras la admisión. Se conservó held. Persistence agregó una restricción temporal de laboratorio que rechazó la escritura de tokens. Resultado uncertain sin tokens y cierre denegado. El STOP probado fue la operación SQL de admin, sin ejecutar las acciones de túnel de EmergencyStop.
