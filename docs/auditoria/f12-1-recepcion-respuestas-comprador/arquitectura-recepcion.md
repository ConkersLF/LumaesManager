# F12.1 · arquitectura recepcion

El punto de entrada es programático y explícito de testing. El webhook público existente conserva su comportamiento.

```mermaid
sequenceDiagram
 participant T as Ensayo privado
 participant F as ReplyFlow
 participant P as PostgreSQL
 participant Q as BullMQ
 participant M as Mercado simulado
 T->>F: Aviso created con ruta auxiliar
 F->>P: SalesNotice y ReplySource y auditoría
 P-->>F: Commit
 F-->>T: Referencia durable
 F->>P: Reservar con propietario y plazo
 F->>Q: Identificadores internos
 Q->>F: Consumir
 F->>M: GET de paquete sin marcado
 F->>P: Verificar vigencia, deduplicar y correlacionar
 P-->>F: Commit de resultado y auditoría
```

ReplyFlow.open exige actor, Market, Interlock de simulación, material de custodia y resolvedor privado de ruta. La notificación nunca es fuente del texto. La ruta auxiliar local resuelve paquete, destinatario esperado, participantes y miembros. Sin ruta previa válida no hay acuse nuevo. El descubrimiento comercial de esa ruta permanece pendiente.
