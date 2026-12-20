# F10.2B.2B.1 · Recuperación segura

VerifyProvision fue suficiente para completar el control pendiente. El proceso no tiene rama de reparación automática. No repetir Provision ni ejecutar una migración por inferencia.

|Resultado|Conducta|
|---|---|
Salida 0|Conservar la instalación y detenerse
Volumen ausente o de otro proyecto|Revisar contexto Docker, etiquetas y origen sin crear volúmenes
SQL parcial o huella distinta|Comparar release, schema y guard con evidencia previa y solicitar autorización específica antes de cualquier escritura
Error de UID, GID, modo, certificado o marcador|Mantener el bloqueo, comprobar procedencia y recuperar únicamente desde material validado
Actividad o servicios inesperados|No detener automáticamente. Revisar con el propietario

En la prueba sintética la ausencia de volúmenes produjo fallo. Con migrate pero sin guard, el lector de archivos pasó y la verificación SQL quedó bloqueada. Solo en ese proyecto desechable se completó guard y se repitió el control con éxito. No trasladar esa secuencia de escritura al proyecto del propietario.
