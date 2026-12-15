# F12.3 · handoff f12 4

Propuesta para trabajo futuro. Exigir una evaluación registrada vigente, recalcular sus dependencias en la misma transacción y comparar su huella. Un resultado SUFFICIENT solo acredita requisitos configurados. La aprobación administrativa deberá tener actor, fecha, versión, motivo y referencia al dictamen. Prever rechazo y solicitud local de corrección sin envío automático.

```mermaid
flowchart LR
 A[Evaluación vigente] --> B{Decisión administrativa futura}
 B --> C[Rechazo o corrección local]
 C --> A
 B --> D[Aprobación explícita]
 D --> E[Revalidación y liberación]
 E --> F[Trabajo por ordinal]
```

Antes de liberar o iniciar cada trabajo revalidar cantidades, clasificación, cancelación y nueva evidencia. Identificar por línea, revisión y ordinal. Registrar por operador inicio, pendientes, preparadas, grabadas e incidencias. Una corrección posterior a aprobación debe suspender su vigencia. Si ya se inició trabajo, separar lo ejecutado y requerir resolución manual sin sobrescribir el historial. Ninguna de estas transiciones se habilitó.

