# F13.2 · reintentos errores

|Motivo|Conducta|
|---|---|
|Proveedor no disponible, timeout o pérdida de cola|La obligación queda recuperable con vencimiento y espera creciente|
|Formato o identidad incompatibles, permisos o respuesta no verificable durante consumo|Ante fallo clasificado permanente se conserva REVIEW|
|Contradicción de versión en proyección|El motor original exige revisión|
|Revocación, expiración, conexión incompatible, STOP o capacidad denegada|Se bloquea la operación y cesa el agente al conocer el motivo|
|PostgreSQL no accesible|UNAVAILABLE sin reconocer un efecto ni consultar una caché de autoridad|
|Reserva antigua o incompatible|Se descarta el trabajo técnico sin modificar la obligación actual|

El recuperador limita la espera exponencial a 60 segundos y marca FAILED al agotar seis intentos. El agente interrumpe su ejecución tras seis fallos consecutivos de dependencia y aplica pausas crecientes. El adaptador privado conserva sus límites propios. El estado FAILED requiere intervención. Un corte después del commit exige consultar recibo antes de repetir y no equivale a ausencia del efecto.

