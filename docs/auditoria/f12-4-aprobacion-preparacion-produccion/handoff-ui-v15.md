# F12.4 · handoff ui v15

La interfaz futura puede partir de las ventas autorizadas existentes y consultar workStatus por venta. Usar summary.state y reasons para información incompleta, approval para revisión y stage y states para trabajo. No existe una bandeja agregada con filtros globales de producción. Ese contrato y la consulta de una liberación histórica expandida quedarían pendientes antes de una bandeja masiva.

Rutas y permisos en contratos-administrativos.md. Ejemplos saneados para POST /api/admin/catalog

```json
{"op":"workStatus","sale":"9507","page":1,"size":20}
```

```json
{"op":"workApply","action":"PREPARE","sale":"9507","expected":2,"fingerprint":"<huella vigente>","request":"00000000-0000-4000-8000-000000000001","line":"00000000-0000-4000-8000-000000000002","ranges":[[1,100]],"count":100,"reason":"CHECKED"}
```

Sustituir los identificadores de ejemplo y la huella por los autorizados. Reutilizar el mismo request solo para repetir el mismo cuerpo. Tras 409 refrescar, mostrar cambios y pedir una nueva decisión. Releer workStatus incluso cuando replay sea verdadero.

Para detalle, usar workMessages, replyContent y replyFiles. Consultar pieceHistory y pieceRead para grupos, excepciones y campos. piecePreview y pieceSave permiten importar y corregir. assessmentPreview, assessmentUnits, assessmentSave, assessmentCurrent y assessmentHistory aportan requisitos, cobertura y suficiencia. Mostrar por separado la aprobación y la liberación. workUnits identifica state físico y effective tras cancelación o suspensión. workHistory ofrece incidencias, reposiciones y verificaciones. No mostrar texto en listados generales ni guardarlo en almacenamiento persistente del navegador.

