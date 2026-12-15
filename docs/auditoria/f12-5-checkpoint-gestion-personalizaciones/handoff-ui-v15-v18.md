# F12.5 · handoff ui v15 v18

Matriz para Antigravity. POST /api/admin/catalog es el BFF privado de mismo origen con cookie OWNER, conexión vigente, ámbito resuelto en servidor, CSRF, no-store y máximo 4096 bytes. sale es una cadena externa y line un UUID interno. Los contratos de trabajo y evaluación paginan desde 1, tamaño 20 por defecto, máximo 50.

| Vista | Completo en testing | Parcial | Pendiente |
| --- | --- | --- | --- |
| v15 Bandeja | workStatus de una venta conocida | Listado comercial y estados por compra | Proyección agregada autorizada con búsqueda, filtros, orden, páginas e indicadores globales |
| v16 Editor | replyPage, replyContent, replyFiles, pieceList, pieceRead, pieceHistory, piecePreview, pieceSave, pieceRequirements, assessmentPreview, assessmentUnits, assessmentCurrent, assessmentSave, assessmentHistory | Listas limitadas por bytes, archivos por referencia, historial de evaluación resumido | Material sintético accesible en navegador y protocolo para cargas mayores si se requieren |
| v17 Aprobación | workMessages, workHistory y workApply con REVIEW, APPROVE, REJECT, CORRECT, RELEASE y PREPARE | Selección por intervalos explícitos y reinicio integral | Confirmar tipos de respuesta y escenarios de conflicto reproducibles con navegador |
| v18 Seguimiento | workStatus, workUnits, workHistory y workApply con START, ENGRAVE, INCIDENT, FAIL, REPLACE, VERIFY, SUSPEND y FINISH | Diario de liberaciones y estado expandido de la última | Expansión de una liberación histórica autorizada y filtros globales |

v15 debe distinguir pendientes de datos, incompletas, revisión, aprobación pendiente, aprobadas, liberadas, preparación, grabado, suspensión, finalización e incidencias. No usar una llamada workStatus por cada venta para construir la bandeja. Definir la agregación en servidor, distinguir condiciones solapadas de estados exclusivos y calcular indicadores sobre el conjunto filtrado completo.

En v16 usar la huella de previsualización de importación y conservar el plan completo. En v17 y v18 usar expected numérico, fingerprint y request UUID por intención. Una repetición idéntica puede devolver replay. Releer el estado antes de continuar. Diferenciar 400, 401, 403, 404, 409, 413 y 503. No mostrar textos privados en listas. Los campos y motivos existentes se detallan en los contratos F12.2–F12.4. Ninguna de estas interfaces se implementó.

