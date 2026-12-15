# F12.5 · correcciones suspensiones

F124 N–R comprueba corrección previa, posterior al grabado, cambio compartido tras preparación, cambio de cantidad y cancelación. F125 añade corrección en IN_PROGRESS y tras QUALITY_APPROVED. workUnits debe conservar state y devolver effective SUSPENDED. FINISH queda bloqueado. Tras evaluación, aprobación explícita con reinicio y nueva liberación, la unidad vuelve a PENDING. No se transfieren las verificaciones.

Los cambios de clasificación y requisitos se cubren en la evaluación y el bloqueo de cierre. La generación ajena y sesión inválida bloquean el acceso. Una nueva compra o variante no hereda ordinales por nombre. El reinicio integral es la única recuperación autorizada actualmente. La recuperación selectiva queda separada de F12.6 y requiere una decisión de negocio antes del uso real.

