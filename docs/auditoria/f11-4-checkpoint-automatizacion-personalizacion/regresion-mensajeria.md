# F11.4 · regresion mensajeria

Los 30 casos de private-flow.test.ts cubren A–X. En A el Worker BullMQ autónomo completó el trabajo de flow.automatic y la reentrega devolvió la intención existente con una llamada privada. Se cerró el Worker al finalizar. PrivateFlow requiere invocación expresa.

SalesNotice → proyección → catálogo → evidencia → decisión y borrador → SendIntent con SendKey y SendAudit → PREPARED → QUEUED → RESERVED → VALIDATING → SENDING. La verificación previa comprueba contexto, vigencia, cancelación, ruta y contenido. Antes de armar puede quedar CANCELLED, BLOCKED o STALE. Tras armar cabe ACCEPTED, CONFIRMED, REJECTED o UNCERTAIN. Solo la conciliación con evidencia permite confirmar un resultado pendiente. MANUAL_REVIEW está admitido por SQL y se observó como decisión, sin transición automática a ese estado de intención.

SQL limita intentos a 0–1 y exige recibo no nulo al aceptar o confirmar. El disparador impide retroceso y restringe cambios posteriores al intento. La propiedad del ticket, vencimiento y validez semántica de la evidencia dependen del consumidor. El esquema por sí solo no valida todo el grafo.

En la suite hubo 120 POST privados con 120 identidades diferentes. En la generación original quedaron 110 CONFIRMED, 10 UNCERTAIN, 1 ACCEPTED, 1 REJECTED, 1 BLOCKED, 1 CANCELLED, 1 QUEUED y 2 STALE. Otro PREPARED quedó protegido tras revocación. No se acredita recepción ni lectura humana.
