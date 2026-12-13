# Corte de emergencia

|Caso privado|Resultado observado|
|---|---|
|STOP durante procesamiento|Recepción suspendida, sin nuevo efecto y sin pérdida de la obligación|
|Reinicio con corte|Bloqueo conservado|
|Ausencia de archivo o lectura denegada al proceso sin privilegios|Acceso denegado en ambos casos|
|Época incorrecta o revocación de la concesión|Operación bloqueada|
|Intento de restablecimiento desde navegador|404|
|Respuesta tardía HTTPS|Cancelación local a los 54 ms con petición ya recibida por el servidor, sin efecto adicional tras 500 ms. Receptor 503|
|Renovación consumida con respuesta perdida|UNCERTAIN, sin reintento ciego|

La cancelación local no revierte una solicitud que alcanzó al proveedor. Conservar evidencia y obligaciones, revisar el estado remoto por un procedimiento autorizado y resolver la incertidumbre antes de reanudar. Sin restablecimiento comercial. Falta propagación coordinada del corte y comprobación de la misma época en todas las réplicas productivas.
