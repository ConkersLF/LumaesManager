# F12.2 · inventario componentes

SalesOrder mantiene la revisión comercial. SalesLine aporta identidad interna, cantidad decimal entera y actividad. Se comprueba la pareja pedido y línea dentro de scope y se conserva la publicación con variante.

CatalogProduct y CatalogRule alimentan classifyCatalog en cada edición. Se coteja el resultado con las líneas y revisiones de CatalogEvaluation. El cliente indica request de evaluación. La base guarda su id interno.

BuyerReply conserva el sobre original. ReplySource delimita procedencia y ReplyAudit conserva el historial de recepción. PieceSource enlaza avisos. DecisionRecord, SendIntent y SendKey siguen en sus módulos anteriores, sin permisos de escritura desde pieces.ts.

