# F12.4 · inventario componentes

SalesOrder y SalesLine conservan la venta, variante, revisión, pago y unidades. CatalogRule, CatalogEvaluation y PieceRequirement determinan los requisitos. PieceRevision y PieceSource conservan la captura cifrada y sus vínculos. BuyerReply, ReplySource y PieceAudit conservan la evidencia y accesos previos.

assessment.ts vuelve a ejecutar la evaluación F12.3 mediante sufficiency.ts y composePiece de piece-plan.ts. Se reutilizan custody.ts y la comprobación de origen de pieces.ts. PieceAssessment fija la versión aprobada. WorkEvent añade decisiones y acciones administrativas. DecisionRecord, SendIntent, SendKey y SendAudit continúan aislados.

