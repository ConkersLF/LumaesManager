# F12.3 · inventario componentes

SalesOrder determina la compra, la revisión y el paquete. SalesLine identifica la publicación, la variante, la actividad y la cantidad. CatalogProduct y CatalogRule se vuelven a clasificar mediante classifyCatalog. CatalogEvaluation conserva las líneas originales evaluadas por F11.

PieceRevision ya aporta el sobre de instrucciones, la regla, el contador y la evaluación asociada. PieceSource vincula ReplySource y BuyerReply. Se reutiliza la comprobación de origen de pieces.ts, además de decrypt de custody.ts y composePiece de piece-plan.ts. PieceAudit conserva sus eventos de acceso y edición originales.

DecisionRecord, SendIntent, SendKey y SendAudit siguen fuera del motor. No se crean entidades para piezas individuales, clientes ni diseños.

