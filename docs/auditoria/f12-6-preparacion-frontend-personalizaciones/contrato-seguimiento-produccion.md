# F12.6 · contrato seguimiento produccion

workStatus entrega stage, aprobación, unidades autorizadas, states, attempts, additionalAttempts, incidents, completed y canWork. Abrir workUnits por line para estado de cada ordinal o releaseUnits para última acción. El grupo se identifica por rango de la revisión autorizada, sin copiar su texto al diario. Usar releaseUnits con from y to para el resumen físico de ese intervalo. canWork es condición general, no garantiza una transición específica.

|Acción|Origen físico|Destino|
|---|---|---|
|PREPARE|PENDING|PREPARED|
|START|PREPARED|IN_PROGRESS|
|ENGRAVE|IN_PROGRESS|ENGRAVED|
|VERIFY|ENGRAVED|QUALITY_APPROVED|
|FAIL|ENGRAVED|INCIDENT|
|INCIDENT|PENDING, PREPARED, IN_PROGRESS o ENGRAVED|INCIDENT|
|REPLACE|INCIDENT|PENDING, intento siguiente|

Se requieren autorización actual y ausencia de cierre. La selección usa una línea, de 1 a 200 pares [inicio,fin] inclusivos ordenados sin solapamiento, dentro de eligible y con count igual a la suma. La operación falla completa si una unidad no cumple. SUSPEND exige motivo y afecta la liberación, no acepta rangos. FINISH requiere CHECKED, total elegible liberado y todas verificadas. Reposición conserva el ordinal comercial. incidents acumulado del diario difiere del contador abierto de bandeja.

