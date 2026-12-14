# Persistencia de la solicitud

```mermaid
erDiagram
  DecisionRecord ||--o| SendIntent : prepara
  MarketConnection ||--o{ SendIntent : identifica
  SendIntent ||--|{ SendKey : protege
  SendIntent ||--|{ SendAudit : registra
```

SendIntent almacena id interno, ámbito de contrato, clave estable de titular y propósito, grupo de órdenes, conversación, decisión y petición del catálogo, actor, conexión, generación y política. Las dimensiones de negocio, aplicación, sitio y vendedor se resuelven por la conexión y el ámbito F09. Se guardan huellas de contenido y ruta, versiones de borrador y plantilla, fechas, estado, reserva, intentos, duplicados detectados, recibo y código saneado.

SendKey guarda una clave única por grupo, conversación y cada orden del mismo propietario y propósito. Todas nacen en la misma transacción que la intención. SendAudit conserva estado, marca temporal, motivo e identidad de intención mediante disparador. Las referencias a decisión y conexión se protegen mediante claves foráneas. Los datos de autenticación se mantienen fuera de las tres tablas.

La intención es a la vez la obligación durable de publicación. La auditoría no afirma que exista un mensaje comercial. Los recibos sintéticos se identifican de manera explícita.
