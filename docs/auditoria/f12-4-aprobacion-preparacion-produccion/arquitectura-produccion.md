# F12.4 · arquitectura produccion

La API ejecuta el cálculo y la operación solicitada en la transacción de catálogo. El historial ordenado permite reconstruir la última liberación sin mantener otra copia mutable de los estados. El id de RELEASE identifica el trabajo de toda la compra. Cada entrada guarda una sola acción local.

```mermaid
flowchart TD
 B[BFF y sesión OWNER] --> C[Bloqueo de ámbito y venta]
 C --> E[Recalcular F12.3]
 E --> R[Reconstruir trabajo]
 R --> Q[Consulta paginada]
 R --> V[Validar versión y acción]
 V --> A[Insertar WorkEvent]
 A --> H[Historial inmutable]
```

La venta, contacto, recepción, cobertura, suficiencia, aprobación, liberación, fabricación y control de calidad se consultan por separado. Ninguna acción se comunica a una máquina o a un comprador.

