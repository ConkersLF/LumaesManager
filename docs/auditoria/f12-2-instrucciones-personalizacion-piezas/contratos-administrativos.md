# F12.2 · contratos administrativos

Las operaciones usan el BFF existente POST /api/admin/catalog, origen del sitio, cookie administrativa y límite 4096 bytes. Tipos en packages/contracts/src/index.ts. Las respuestas exitosas señalan commercial y automationAllowed falsos.

| op | Entrada además de sale | Resultado |
| --- | --- | --- |
| pieceList | ninguna | rows con últimas revisiones por línea |
| pieceHistory | line, before opcional | hasta 20 metadatos descendentes |
| pieceRead | line, version y piece opcionales | plan, reason, notices, effective si se pide ordinal |
| piecePreview | edición con list y column | previsualización y confirm |
| pieceSave | edición y confirm para listas | metadatos de revisión |
| replyContent | notice | texto individual autorizado |
| replyFiles | notice | referencias y estados |

Edición requiere line, evaluation como request de evaluate, expected desde cero, reason y plan. notices es opcional. Los metadatos de revisión devuelven el id interno de evaluación. Los errores distinguen entrada 400, sesión 401, autorización 403, ausencia 404, conflicto 409 e indisponibilidad de escritura 503. Para lectura comprobar outcome antes de mostrar datos.

