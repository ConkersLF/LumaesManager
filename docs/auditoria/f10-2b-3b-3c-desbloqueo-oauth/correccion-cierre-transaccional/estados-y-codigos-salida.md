# Estados y codigos salida

| Señal | Interpretación | Acción |
|---|---|---|
| PREPARACION con CLOSED_PENDING_RECONCILIATION | Admisión cerrada, exchanging presente | Salida no cero si persiste. Conservar procesos |
| UNCERTAIN_REQUIRES_REVIEW | Resultado o vínculo insuficiente | Salida no cero. Investigar |
| EGRESS_STOP_BLOCKED | No hay prueba de drenaje | No detener |
| ADMIN_TRANSITION_BUSY | Otro operador tiene la exclusión | Salida no cero. Esperar |
| CLOSED_AND_RECONCILED | Conciliación SQL positiva | Exigir también éxito del comando Docker y código 0 |

El JSON incluye window_id, contadores y clasificación. No usar una línea de salida aislada como autorización. En Windows PowerShell 5.1 invocar con proceso independiente y verificar LASTEXITCODE, o capturar la excepción terminante. El informe de cierre puede preceder a un error de Docker.
