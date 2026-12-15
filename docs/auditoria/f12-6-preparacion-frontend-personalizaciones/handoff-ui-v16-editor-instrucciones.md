# F12.6 · handoff ui v16 editor instrucciones

Usar POST /api/admin/catalog y PersonalizationResponses. Para 86019 pedir replyPage con sale, después replyContent y replyFiles con sale y notice correlacionado. Mostrar sólo tras gesto explícito y outcome OK. No descargar ni dar por verificado un diseño. Para 86017 consultar pieceList, elegir line y solicitar pieceRead con piece. Ejemplo con UUID ilustrativo

```json
{"op":"pieceRead","sale":"86017","line":"00000000-0000-4000-8000-000000000001","piece":12}
```

Extracto de respuesta sintética

```json
{"outcome":"OK","version":1,"effective":{"piece":12,"fields":{"phrase":"Grupo dos"},"origin":{"phrase":"group"},"replaced":[]}}
```

Preservar plan completo al corregir, incluidas excepciones y notices. Consultar la revisión previa con pieceHistory. Ejemplo de alta sobre venta sin instrucciones, sustituyendo line y el request UUID de evaluate por los efectivos

```json
{"op":"pieceSave","sale":"86001","line":"00000000-0000-4000-8000-000000000001","expected":0,"evaluation":"00000000-0000-4000-8000-000000000002","reason":"Ensayo","plan":{"common":{"phrase":"Serie"},"groups":[{"from":1,"to":3,"fields":{"design":"A"}}],"units":[{"piece":2,"fields":{"name":"Muestra"}}]}}
```

En 86020 seguir importaciones-limites.md para piecePreview y confirm. Medir los dos cuerpos, jamás fraccionar el plan. En 409 conservar propuesta en memoria, releer versión y solicitar decisión. En 413 explicar el límite y dejar el plan intacto. En 86002 comparar 15/20 con 86003, donde 20/20 asignadas y sólo 15 suficientes. Leer requisitos, motivos e indicadores mediante assessmentPreview y assessmentUnits. Guardar evaluación sólo por acción explícita. Ver contrato-editor-instrucciones.md para límites y alcance compartido de reglas.
