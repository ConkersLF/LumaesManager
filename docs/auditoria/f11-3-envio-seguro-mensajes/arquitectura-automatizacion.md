# Arquitectura del envío privado

```mermaid
flowchart TD
  N[Evento autorizado de prueba] --> S[SalesNotice durable F09]
  S --> R[Consulta tipada de la orden F08]
  R --> P[SalesOrder y SalesLine]
  P --> C[CatalogEvaluation F11.1]
  C --> E[Manifiesto privado y páginas F08]
  E --> D[DecisionEvidence y DecisionRecord F11.2]
  D --> I[SendIntent y SendKey en PostgreSQL]
  I --> Q[BullMQ fixture-engraving]
  Q --> W[Worker con reserva SQL]
  W --> V[Verificación actual de venta, catálogo, evidencia y corte]
  V --> A[SENDING confirmado en SQL]
  A --> H[Servidor HTTPS privado]
  H --> T[Resultado y SendAudit]
  T --> U[Conciliación de sólo lectura]
```

La composición PrivateFlow se construye de manera explícita. La notificación es durable antes de leer el recurso. El consumidor de mensajería utiliza BullMQ, pero la autoridad de reserva y reintento sigue en PostgreSQL. El proveedor sólo existe en el ensayo. No se añadió un consumidor al arranque de API ni del Worker habitual.

Se reutilizan SalesNotice, SalesOrder, SalesLine y la revisión canónica F09. SalesEffect sigue siendo evidencia de proyección, sin significado de contacto. Se mantienen el evaluador de catálogo, la decisión F11.2 y su plantilla, evidencia y registro. MarketConnection determina identidad y generación. MarketAudit no se confunde con auditoría de envío. LabContactAttempt y las reglas históricas permanecen separados. La cola antigua no recibe trabajos de esta fase.

La persistencia, las transiciones, las reservas y las reglas de incertidumbre son independientes de un proveedor real. El transporte compilado en esta fase sólo admite el contrato privado. Una incorporación comercial exige otro adaptador revisado, permisos verificados y una autorización independiente.
