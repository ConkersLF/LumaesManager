# F12.3 · arquitectura validacion

Se mantiene el monolito modular. assessment.ts reúne la información comercial y conserva evaluaciones. sufficiency.ts interpreta únicamente configuraciones de campos, compone cada ordinal y acumula los resultados sin consultas de red ni SQL.

```mermaid
flowchart TD
 B[BFF privado] --> C[Catálogo y sesión OWNER]
 C --> L[Bloqueo de ámbito y orden]
 L --> V[Clasificación y versiones]
 V --> D[Descifrado autorizado]
 D --> P[composePiece]
 P --> R[Requisitos y conflictos]
 R --> T[Resumen y página]
 T --> Q[Consulta]
 T --> S[Registro explícito con huella esperada]
```

La persistencia es opcional para evaluar y obligatoria para conservar un dictamen histórico. El lector recalcula la vigencia en cada consulta. No hay proceso periódico ni consumidor de cola nuevo.

