# F12.3 · persistencia auditoria

PieceAssessment conserva id, scope, sale interno, actor, fecha, fingerprint y result JSON con resumen, líneas y metadatos de evidencia. La restricción única sobre ámbito, orden y huella impide duplicar evaluaciones equivalentes. El actor corresponde al primer registro. Las consultas y repeticiones equivalentes no crean eventos adicionales. PieceRequirement audita de forma equivalente cada cambio de configuración.

assessmentPreview, assessmentCurrent, assessmentUnits y assessmentHistory no escriben. assessmentSave recomputa y exige la huella esperada. La salida saved incluye id y created cuando existe coincidencia. No se persisten instrucciones privadas, mensajes ni páginas expandidas. Para consultar texto se conservan los contratos F12.2.

