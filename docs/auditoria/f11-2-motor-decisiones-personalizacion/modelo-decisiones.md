# Estados y transiciones

| Estado | Interpretación y siguiente paso |
|---|---|
| WAITING_PAYMENT | Pago pendiente. Esperar confirmación y evaluar de nuevo |
| CANCELLED | Cancelación confirmada. Retirar cualquier borrador activo y retener historia |
| NOT_REQUIRED | Las líneas verificadas son estándar |
| WAITING_DATA | Cobertura de pago, líneas, paquete o historial insuficiente |
| WAITING_CONVERSATION | Falta relación verificada con el hilo |
| MANUAL_REVIEW | Configuración, compra histórica, conflicto o texto que requiere revisión |
| ALREADY_REQUESTED | Evidencia verificada de solicitud previa equivalente |
| ALREADY_PROVIDED | Datos verificados para todas las piezas y revisiones correspondientes |
| DRAFT_READY | Borrador local vigente sin autorización para enviar |
| BLOCKED | Incertidumbre, restricción, generación distinta o respuesta atrasada |
| STALE | Cambió una entrada, expiró el resultado o la evaluación ya no coincide |

La transición es una nueva evaluación explícita, nunca una autorización automática. Una decisión vigente puede pasar a STALE por invalidación o vencimiento. El estado original permanece consultable. Una baja posterior prevalece sobre una revisión de catálogo obsoleta. Las esperas se resuelven sólo tras renovar evidencia y, si cambió la venta o regla, obtener otra CatalogEvaluation. Una solicitud preparada anteriormente exige revisión si cambia la intención. No se transita a enviado.

```mermaid
stateDiagram-v2
  [*] --> Evaluar
  Evaluar --> Espera
  Evaluar --> Revision
  Evaluar --> SinSolicitud
  Evaluar --> DRAFT_READY
  DRAFT_READY --> STALE
  Espera --> STALE
  Revision --> STALE
  SinSolicitud --> STALE
  STALE --> Evaluar : nueva petición autorizada
```

Espera, Revision y SinSolicitud agrupan los estados de la tabla sólo para el diagrama.
