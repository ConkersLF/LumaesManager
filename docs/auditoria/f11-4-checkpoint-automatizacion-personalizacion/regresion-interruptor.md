# F11.4 · regresion interruptor

Caso U rechazó recepción, despacho, recuperación y consumo con corte persistente antes de reservar. Conservó QUEUED sin llamadas. El corte al llegar al proveedor produjo UNCERTAIN. Q verificó revocación y conservación del PREPARED. La prueba auxiliar CUT_BLOCKED verificó archivo ausente, época distinta, corte en beforeIntent sin nueva intención, rechazo al reconstruir el flujo con el corte vigente y corte en beforeArm con cero intentos y cero llamadas para esa compra.

Monitor comprobó parada durante procesamiento, reinicio bloqueado y sesión revocada. No existe operación de reactivación en el contrato del navegador. El corte local no deshace una aceptación externa. Falta coordinación durable entre hosts.
