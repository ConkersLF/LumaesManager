# Estados y transiciones

```mermaid
stateDiagram-v2
  [*] --> PREPARED
  PREPARED --> QUEUED
  QUEUED --> RESERVED
  RESERVED --> VALIDATING
  VALIDATING --> BLOCKED
  VALIDATING --> CANCELLED
  VALIDATING --> STALE
  QUEUED --> PREPARED : vencida sin intento
  RESERVED --> PREPARED : vencida sin intento
  VALIDATING --> PREPARED : vencida sin intento
  VALIDATING --> SENDING
  SENDING --> ACCEPTED
  SENDING --> CONFIRMED
  SENDING --> REJECTED
  SENDING --> UNCERTAIN
  UNCERTAIN --> CONFIRMED : lectura concluyente
  ACCEPTED --> CONFIRMED : lectura concluyente
```

PREPARED significa intención registrada. QUEUED es reserva de publicación y puede existir aunque Redis no recibiera el trabajo. RESERVED asigna un consumidor y VALIDATING comprueba la elegibilidad. SENDING fija el punto durable después del cual no se presume seguro repetir. Puede preceder por poco a la apertura del socket.

ACCEPTED acredita recepción privada, CONFIRMED exige el contrato completo de confirmación ficticia y REJECTED un rechazo inequívoco sin aceptación. UNCERTAIN conserva toda posibilidad de aceptación. BLOCKED, STALE y CANCELLED detienen la preparación. MANUAL_REVIEW está reservado en SQL y el motor previo puede requerir revisión sin crear intención. Ningún estado asegura entrega o lectura del comprador.
