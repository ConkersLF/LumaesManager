# F12.3 · handoff ui v15

Usar POST /api/admin/catalog con sesión de propietario y mismo origen. Parámetros de ejemplo sintéticos

```json
{"op":"assessmentPreview","sale":"9327","page":1,"size":20}
```

Fragmento saneado del resumen del ensayo de cobertura completa con suficiencia parcial

```json
{"summary":{"acquired":"20","eligible":20,"assigned":20,"unassigned":0,"complete":15,"incomplete":5,"coverage":100,"sufficiency":75,"state":"INCOMPLETE","reasons":["MISSING_NAME"]}}
```

Usar rows para presentar los requisitos, ruleVersion, requirementVersion y version de instrucciones. Las cantidades review, files y conflicts son subconjuntos que pueden coincidir. Consultar unresolvedLines antes de interpretar los porcentajes. Para ver los pendientes usar el line real de la fila en lugar del UUID de ejemplo.

```json
{"op":"assessmentUnits","sale":"9327","line":"00000000-0000-4000-8000-000000000001","filter":"incomplete","page":1,"size":20}
```

Para conservar el dictamen enviar assessmentSave con expected tomado de fingerprint. Ante 409 refrescar la vista. assessmentCurrent devuelve status y saved. assessmentHistory muestra resúmenes históricos, sin detalle histórico de piezas expandido. Usar pieceRead para common, groups, units y excepciones. pieceHistory y pieceSave gestionan correcciones. replyContent y replyFiles requieren selección expresa del aviso. El contenido privado debe permanecer en memoria temporal.

No hay autorización de trabajo, descarga de diseños, inspección binaria ni acciones de producción. Consultar estados-suficiencia.md y contratos-administrativos.md.

