# Aprovisionamiento controlado de Egress (`Sección 23`)

- **Estado actual:** **NO EJECUTADO — PENDIENTE DE ETAPA 2.**
- **Comprobación en vivo e infraestructura:**
  - `docker volume inspect lumaescommercial_egresskey`: inexistente (`no such volume`).
  - `quarantine` SQL: `has_auth_windows = false`, función `consume_egress_call` ausente y rol `egress_mediator` ausente.
  - El contenedor actual `lumaescommercial-egress-1` (`Exited (0)`) es únicamente un stub residual generado por `HALLAZGO-OP-01` en `compose.commercial.close-3c.yaml` (`mounts=[]`), **no** un mediador aprovisionado.
- **Acciones pendientes tras resolver `HALLAZGO-OP-01` y recibir autorización expresa de Etapa 2:**
  1. Retirar el contenedor huérfano `lumaescommercial-egress-1` (`Exited (0)`) y la red `lumaescommercial_default` antes de aprovisionar.
  2. Ejecutar `commercial-provision.ps1 -Action AddEgress -ProjectName lumaescommercial -ExtraComposeFiles @($close3c)` y `VerifyEgress` comprobando certificados mTLS, permisos de archivos, `guard_v3.sql`, `auth_windows`, `consume_egress_call`, `api_audit`, rol `egress_mediator` y cero consumos externos.
