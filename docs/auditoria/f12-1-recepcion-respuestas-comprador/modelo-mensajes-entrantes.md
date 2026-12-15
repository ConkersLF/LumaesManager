# F12.1 · modelo mensajes entrantes

Los identificadores externos se mantienen como texto. La clave tenant representa negocio, proveedor, contrato, aplicación, vendedor, ambiente y sitio. scope incluye además conexión y generación. SalesNotice retiene los datos originales de ámbito y la hora de recepción.

```mermaid
erDiagram
 SalesNotice ||--o| ReplySource : origina
 BuyerReply o|--o{ ReplySource : observado
 ReplySource ||--o{ ReplyAudit : registra
 SalesOrder }o..o{ ReplySource : evidencia
 DecisionRecord }o..o{ ReplySource : candidatos
 SendIntent }o..o{ ReplySource : contacto
```

BuyerReply almacena identidad estable, participante pseudónimo, paquete, conversación, fechas, huella autenticada, sobre cifrado y metadatos. Solo hay dirección entrante. ReplySource conserva procedencia, estado, vínculo al mensaje y conjuntos de órdenes, solicitudes, decisiones e intenciones. Las referencias en arreglos son evidencia de la observación y no FK individuales. ReplyAudit registra actor, instante y evento sin texto libre.
