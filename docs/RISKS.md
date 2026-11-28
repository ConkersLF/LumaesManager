# Registro de riesgos
Evaluación cualitativa inicial. Probabilidad e impacto se expresan como alta/o, media/o o baja/o; revisar al cerrar cada fase.

| ID y riesgo | Probabilidad / impacto | Mitigación y señal de revisión | Estado | Fase |
|---|---|---|---|---|
| R01 Motivo o permiso impide iniciar contacto | Alta / alto | Elegibilidad por paquete y acción, plantilla oficial cuando proceda; abstención y tarea interna | Abierto, requiere validación de canal | 6,9 |
| R02 Aviso ausente, duplicado o desordenado | Alta / alto | Inbox/outbox, releer venta vigente y conciliar con ventanas solapadas; medir atraso | Diseñado | 3,5,6 |
| R03 Mensaje aceptado con respuesta perdida | Media / alto | Intención única; cuarentena del resultado incierto y resolución con evidencia | Diseñado | 3,6,9 |
| R04 Node 26 fuera de matriz explícita de Prisma 7 | Alta / alto | Probar rama soportada o runtime 24 aislado; vigilar binario real del agente | Abierto | 2 |
| R05 Edición concurrente o publicación accidental | Media / alto | Un editor por archivo, revisar el diff y reservar el push al propietario | Vigente | 1–12 |
| R06 Caída de BD o pérdida de volumen | Media / alto | Backup privado, restauración y reconciliación; aprobar RPO/RTO | Abierto | 2,10,11 |
| R07 Exposición de token, diseño o dato del comprador | Media / alto | Cifrado, redacción, ACL por objeto, retención limitada y prueba de acceso | Diseño pendiente de ejecución | 2–11 |
| R08 Simulación discrepa del canal real | Alta / alto | Registro de fuentes y contraste autorizado antes de piloto | Abierto | 3,9 |
| R09 Interferencia con otros contenedores | Baja / alto | Verificar inventario y bindings, proyecto aislado y recursos propios | Control previsto | 2,11 |
| R10 Plazo marítimo supera cobertura | Media / alto | Plazo configurable 50–60 días, margen y revisión de demanda a 30/60 días | Abierto | 7 |
| R11 Renovaciones de token concurrentes | Media / alto | Exclusión por cuenta, versión de credencial y reautorización ante pérdida | Diseñado | 9 |
| R12 Grabado con diseño anterior o partida errónea | Media / alto | Aprobación por revisión y línea, suspensión del trabajo al cambiar diseño | Diseñado | 5–7 |
| R13 Aumento de alcance retrasa instrucciones | Media / alto | Cerrar recorrido en F6; inventario completo, push y móvil en fases propias | Vigente | 4–8 |
