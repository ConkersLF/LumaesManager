# F12.6 · inventario contratos

Todas las filas usan POST /api/admin/catalog, JSON UTF-8, OWNER con sesión activa, conexión habilitada para orders y messages de lectura y generación fijada en testing. replyPage exige ambos permisos. La API deduce el ámbito. Nunca pasar actor, vendedor ni conexión. LocalCatalogCommand discrimina por op. PersonalizationResponses[op] es el tipo exacto de éxito en packages/contracts/src/index.ts. Los UUID se representan como string, sale es una cadena decimal. P significa page y size numéricos opcionales (1 y 20, máximo 50 por página). Todos admiten 200, 400 por forma, 401 por sesión, 403 por autorización u origen, 413 por cuerpo y 503 por indisponibilidad. Se indican errores adicionales típicos.

|Operación|Entrada adicional a op|Respuesta o filas|Efecto y auditoría|UI|
|---|---|---|---|---|
|personalizationBoard|BoardQuery, P, sort, filters|BoardResponse|lectura agregada|15|
|replyPage|ReplyPageQuery, P, sale, notice, request, conversation, state o provenance opcionales|ReplyPage|ReplyAudit ACCESS por fila, 404 notice|16–17|
|replyContent|sale, notice UUID|Access texto|PieceAudit, 404/409|16–17|
|replyFiles|sale, notice|Access referencias|PieceAudit, 404/409, sin binarios|16|
|pieceList|sale|Access PieceInfo por línea|PieceAudit, 404, últimas versiones|16|
|pieceHistory|sale, line UUID, before entero opcional exclusivo|Access PieceInfo|PieceAudit, 404, 20 descendentes|16|
|pieceRead|sale, line, version y piece enteros opcionales|Access plan y composición|PieceAudit, 404|16|
|piecePreview|PieceEdit, list y column|Access plan y confirm|PieceAudit, 404/409, sólo importación|16|
|pieceSave|PieceEdit, confirm si lista|Access PieceInfo|PieceRevision, PieceSource y PieceAudit, 404/409|16|
|pieceRequirements|sale, rule UUID, expected entero, alternatives y exclusions matrices|id, rule, version|PieceRequirement versionado para regla, 404/409|16|
|assessmentPreview|sale, P|CheckResult|cálculo, 404|16–17|
|assessmentUnits|sale, line, P, filter opcional|ordinal, motivos, origen|lectura, 404|16|
|assessmentCurrent|sale, P|CheckResult con status y saved|lectura, 404|16–17|
|assessmentSave|sale, P, expected string|CheckResult|PieceAssessment por huella, 404/409|17|
|assessmentHistory|sale, P|resúmenes con current|lectura, 404|16–17|
|workStatus|sale, P|WorkMeta, resumen y líneas|lectura, 404|17–18|
|workMessages|sale, P|notice, accessible y resolution|lectura, 404|17|
|workUnits|sale, line, P|UnitDetail|lectura de última liberación, 404|18|
|workHistory|sale, P, action opcional|WorkDetails, motivo y versión|diario descendente, 404|17–18|
|workReleases|sale, P|ReleaseInfo|lectura, 404|18|
|releaseUnits|sale, release y line UUID, from y to enteros opcionales, P|ReleaseUnitsResponse|lectura, 404|18|
|workApply|WorkWrite y selección según acción|id, version, action, replay|WorkEvent si nuevo, 404/409|17–18|

PieceEdit reúne sale, line, expected numérico, evaluation UUID de solicitud, reason, plan y opcionalmente notices, list, column. WorkWrite requiere sale, action, expected numérico, fingerprint, request UUID y reason. Para obtener evaluation se usa además evaluate con request y orders (1–50), que registra CatalogEvaluation. Acceso a contenido puede devolver DAMAGED o UNAVAILABLE con 200. Las lecturas de detalle pueden recalcular y abrir contenido de esa venta. El BFF no permite una búsqueda global en texto privado.

