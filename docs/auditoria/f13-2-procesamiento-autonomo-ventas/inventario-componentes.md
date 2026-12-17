# F13.2 · inventario componentes

Referencia de partida en main, checkpoint-f12-frontend-personalizaciones, ebc11e8b8910b20bcb8043de04d824310dd5c985. Se preservó el trabajo local de F13.1, incluido el SQL ya desplegable. Esta entrega aún requiere consolidación en Git.

|Componente|Uso en F13.2|
|---|---|
|AdminAuth, BFF y operational.ts|Identidad humana al registrar, conceder o revocar. El ejecutor se identifica con Ed25519|
|OperationalPrincipal y OperationalGrant|Identidad, revisión, entorno, vigencia, ámbito y época de F13.1|
|OperationalReservation y OperationalAudit|Reserva técnica, instancia que la toma, eventos y denegaciones agrupadas|
|MarketConnection, MarketAudit e Interlock|Conexión privada, generación y control de acceso de F08 y F10. Se conservó su auditoría|
|Inbox F07 y Sales F09|Se mantiene la entrada histórica. La nueva entrada usa Sales.receive, el registro durable específico de ventas|
|SalesNotice, SalesCursor, SalesOrder, SalesLine, SalesShipment y SalesEffect|Obligaciones, avance de páginas, proyección y deduplicación originales|
|Worker, monitor y PrivateFlow|Se mantienen separados. No se convirtió al worker general en administrador ni se arrancaron flujos de envío|
|F11.2, F11.3, F12.1 y personalizaciones|Fuera del camino autónomo. Se verifican por regresión y recuentos|

El contrato de lectura administrativa continúa resolviendo la huella con scopeOf. La presentación y los contratos de navegación previos se conservan. El agente añadido es específico de este laboratorio.

