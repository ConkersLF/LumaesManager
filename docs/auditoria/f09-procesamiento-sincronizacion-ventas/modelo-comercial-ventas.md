# Decisión de persistencia

|Existente|Decisión|
|---|---|
|Business, User, AdminSession|Reutilizar ámbito y autorización del propietario vía F04 y F08|
|IntegrationAccount, Product, Listing, SaleOrder, OrderLine|Preservar sus relaciones y seed. No vincular ventas nuevas con cuentas ni catálogo de prueba|
|IncomingEvent, IdempotencyRecord|Conservar. F09 requiere generación, intento, vencimiento y propósito diferenciados|
|LabOrderProjection, LabListingRule, LabGuide, LabContactAttempt|Solo laboratorio. Los contratos de pantalla, indicadores de grabado y mensajes demo no autorizan ventas|
|FixtureConnection, FixtureAudit, FixtureInbox, FixtureEffect|Mantener restricciones y datos sintéticos sin promoción|
|MarketConnection y MarketAudit|Reutilizar contexto y controles de F08 sin copiar credenciales|

SalesNotice conserva la identidad de conexión y generación. El ámbito se deriva con SHA-256 de negocio, conexión, generación, aplicación, vendedor, sitio, ambiente, proveedor y clase con prefijo contract:testing. SalesOrder identifica una orden externa por ámbito y conserva fechas, estado, importes, pagos mínimos en JSON, referencias, calidad y conciliación. SalesLine depende de la orden. SalesShipment se comparte por referencia externa del mismo ámbito. SalesEffect y SalesCursor distinguen revisiones y recorridos. No hay tablas de contenido de conversaciones ni integraciones de pago independientes.
