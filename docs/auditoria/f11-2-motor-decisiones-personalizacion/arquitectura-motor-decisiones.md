# Arquitectura de F11.2

```mermaid
flowchart TD
  A[Propietario en entorno privado] --> B[BFF y guardia F04]
  B --> C[Transacción F11.1 por ámbito]
  C --> D[Evaluación persistida]
  E[Proyección F09] --> F[Comprobar vigencia]
  D --> F
  G[Reglas F11.1] --> F
  F --> H[Pago, cancelación y cobertura]
  I[Evidencia sintética versionada] --> H
  H --> J[Historial de contacto y restricciones]
  J --> K[Decisión local]
  L[Plantilla aprobada] --> K
  K --> M[Registro de decisión y posible borrador]
```

El servicio se ejecuta después de persistir la proyección y exclusivamente por petición. El código de dominio valida pagos, evidencia y texto en decision-engine.ts. La coordinación transaccional reside en decision.ts. La entrada reutiliza catalog.ts y las barreras existentes. El evaluador no tiene credenciales de canal, destinatario de envío, cliente de escritura ni trabajo BullMQ.

Las órdenes y reglas son fuentes locales. El historial privado de prueba y las plantillas se preparan en fixtures de PostgreSQL. Si no hay evidencia de paquete o de conversación, la API no la improvisa. Los eventos de base sólo invalidan decisiones. No invocan el motor ni recorren ventas históricas.
