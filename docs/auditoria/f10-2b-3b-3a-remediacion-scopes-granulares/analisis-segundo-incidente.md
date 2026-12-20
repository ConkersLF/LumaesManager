# F10.2B.3B.3A · Análisis del segundo incidente

|Intento|Respuesta del mediador|Observación interna|Motivo local|Canje / identidad|
|---|---|---|---|---|
|Primero|200 en 445 ms|oauth en 461 ms|scope_invalid|1 / 0|
|Segundo|200 en 387 ms|oauth_internal en 439 ms|scope_unexpected|1 / 0|

El diagnóstico de 3B.3 acredita un string no vacío de 375 caracteres dentro de los límites sintácticos. Algún elemento no pertenecía al conjunto básico. No acredita presencia de read u offline_access, URN, producto, nivel ni combinación concreta. Los elementos ya no pueden recuperarse de la evidencia histórica. Tampoco prueba que ambos intentos fallaran por idéntica causa.

La respuesta del canje no valida al vendedor. No hubo GET de identidad ni custodia. La confirmación del propietario sobre la revocación del primer intento no cubre el segundo.
