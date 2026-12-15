# F12.1 · inventario componentes

FixtureInbox y FixtureEffect de F07 conservan su dominio de fixtures. SalesNotice de F09 ya admite messages, identidad por evento y ámbito, contador de duplicados, reintentos y propietario. Se reutiliza con una reserva específica para mensajes. SalesEffect y SalesCursor continúan dedicados a proyecciones y sincronización de ventas. No se movieron obligaciones históricas de REVIEW a la cola.

SalesOrder da la relación entre venta y paquete. SalesLine se reserva para la fase de instrucciones. MarketConnection acredita generación y permisos. El cliente F08, Controlled, Interlock, comprobación de conversación y selección del transporte se comparten con F11. DecisionEvidence conserva la evidencia previa de contacto. DecisionRecord permite localizar las decisiones y CatalogEvaluation identifica las solicitudes. SendIntent, SendKey y SendAudit pertenecen a la emisión. No se utilizaron sus claves para deduplicar recepción.

La protección F04 y el contrato POST de catálogo ya resuelven contexto de servidor. PrivateChannel permanece reservado al simulador de salida y no recibe mensajes del comprador. La autorización de lectura de ReplyFlow no habilita transmisión.
