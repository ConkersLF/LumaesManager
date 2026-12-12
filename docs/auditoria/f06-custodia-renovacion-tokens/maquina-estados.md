# Estados y responsables

| Origen | Evento | Destino |
|---|---|---|
| Sin fila o DISCONNECTED | Inicio F05 | AUTHORIZATION_PENDING en Redis, con caducidad. La conexión visible conserva el estado anterior |
| Pendiente | Denegación, vencimiento o fallo de custodia | Sin nueva conexión. Se conserva la anterior si existía |
| Pendiente | Consentimiento validado y commit de custodia | CONNECTED |
| CONNECTED | Se alcanza reviewAt | REFRESH_REQUIRED derivado por la consulta |
| Revisión vencida | Reserva transaccional ganada | REFRESHING |
| REFRESHING | Par nuevo confirmado | CONNECTED con versión incrementada |
| REFRESHING | invalid_grant, 400, permisos o identidad inválidos | REAUTHORIZATION_REQUIRED |
| REFRESHING | Señal explícita fixture_revoked con 403 | REVOKED y sobres borrados |
| REFRESHING | 401 de cliente | DISABLED |
| REFRESHING | Fallo criptográfico previo | ERROR |
| REFRESHING | 429, 5xx, pérdida, timeout, JSON defectuoso, persistencia fallida o abandono | REFRESH_UNCERTAIN |
| Cualquier fila | Baja local autorizada | DISCONNECTED |
| Cualquier fila | Nueva autorización confirmada | CONNECTED con generación nueva |

Solo CONNECTED con revisión vencida puede reservarse. No hay transición automática desde un error, una baja o una incertidumbre a CONNECTED. Corregir primero la causa y obtener una autorización nueva. Ninguno de estos estados concede capacidad comercial.
