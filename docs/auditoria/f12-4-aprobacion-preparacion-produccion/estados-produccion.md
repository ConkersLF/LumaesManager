# F12.4 · estados produccion

Transiciones autorizadas para OWNER en trabajo sintético vigente

```mermaid
stateDiagram-v2
 PENDING --> PREPARED: PREPARE
 PREPARED --> IN_PROGRESS: START
 IN_PROGRESS --> ENGRAVED: ENGRAVE
 ENGRAVED --> QUALITY_APPROVED: VERIFY
 ENGRAVED --> INCIDENT: FAIL
 PENDING --> INCIDENT
 PREPARED --> INCIDENT
 IN_PROGRESS --> INCIDENT
 ENGRAVED --> INCIDENT
 INCIDENT --> PENDING: REPLACE
```

REPLACE abre el intento siguiente. INCIDENT exige reposición para continuar esa unidad. No se permite saltar pasos, repetir una verificación como nueva ni modificar retrospectivamente un intento. SUSPENDED y CANCELLED son estados efectivos superpuestos a la última acción física, preservada en state. FINISH requiere verificación de toda la liberación.

