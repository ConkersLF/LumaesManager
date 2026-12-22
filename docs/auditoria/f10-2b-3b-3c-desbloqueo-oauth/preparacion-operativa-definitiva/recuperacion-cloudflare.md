# Recuperación de Cloudflare Tunnel (`Sección 19`)

- **Estado:** **NO EJECUTADA (DETENIDA POR `HALLAZGO-OP-01`)**.
- **Motivo exacto:** Al revisar [`scripts/commercial-control.ps1:209`](../../../../../scripts/commercial-control.ps1#L209), la acción `TunnelUp` ejecuta `docker @($composeArgs + @('-f', $tunFile, '--profile', 'prepare', '--profile', 'tunnel', 'up', '-d', '--wait'))`. Dado que `$composeArgs` incluye `compose.commercial.close-3c.yaml` sin `compose.commercial.egress.yaml`, ejecutar `TunnelUp` volvería a tropezar con `container lumaescommercial-egress-1 exited (0)` (`HALLAZGO-OP-01`).
- **Estado actual de `connector` y dominios:**
  - `lumaescommercial-connector-1` (`cloudflare/cloudflared@sha256:4955524a...`) continúa detenido en `Exited (255)` con `lumaescommercial_tunnelkey` intacto.
  - No se creó ningún túnel nuevo, no se modificó DNS ni Cloudflare Access, no se intervino `rem.lumaes.store` y permanece pendiente comprobar `manager.lumaes.store` y `api.lumaes.store` externamente tras resolver `HALLAZGO-OP-01` y ejecutar `TunnelUp`.
