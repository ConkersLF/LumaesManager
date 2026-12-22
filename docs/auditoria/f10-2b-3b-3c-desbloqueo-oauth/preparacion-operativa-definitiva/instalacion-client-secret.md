# Instalación privada del Client Secret (`Sección 22`)

- **Estado actual:** **DIFERIDO (`CLIENT_DEFERRED`) — PENDIENTE DE ETAPA 2.**
- **Comprobación ejecutada:** [`scripts/commercial-provision.ps1`](../../../../../scripts/commercial-provision.ps1) `-Action VerifyClientSecret -ProjectName lumaescommercial -ExtraComposeFiles @($close3c)` devolvió `rc=1` (ausente/diferido, consistente con `deferred=true` observado en el respaldo verificado `lumaescommercial-prep-20261221-recup.box`).
- **Condiciones para ejecutar en Etapa 2:** Tras resolver `HALLAZGO-OP-01` y concluir Etapa 1 (`Up` y `TunnelUp` en `rc=0`) con autorización expresa del propietario, el propietario ejecutará privadamente `InstallClientSecret` y posteriormente `VerifyClientSecret` usando `$close3c` (`lumaescommercial:3c-close-01`), sin imprimir secretos y sin realizar canje real alguno.
