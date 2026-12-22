# Compatibilidad del controlador antes de aprovisionar `Egress` (`Sección 16`)

Se verificó la compatibilidad de [`scripts/commercial-control.ps1`](../../../../../scripts/commercial-control.ps1) y [`infrastructure/docker/compose.commercial.close-3c.yaml`](../../../../../infrastructure/docker/compose.commercial.close-3c.yaml) frente a una instalación sin `AddEgress` (`auth_windows=false`, `lumaescommercial_egresskey` inexistente).

## 1. Compatibilidad de `drain-status` (acreditada sin dependencia circular)

- `admin.cjs:56` (`reconciliation`) comprueba explícitamente `to_regclass('public.auth_windows') IS NOT NULL AS ok` y, al no existir aún `AddEgress`, omite `auth_windows` evaluando `flows WHERE generation=$1`.
- Probado en vivo mediante `docker compose ... migrate drain-status` con `$close3c`:
  - **`DRAIN_STATUS_RC=0`**
  - Salida: `{"mode":"PREPARACION","generation":1,"state":"CLOSED_AND_RECONCILED","windows":[],"heldFlows":0,"inFlightExchanging":0,"uncertainFlows":0,"unreconciledTokenWindows":0,"pendingReconciliation":false}`
- `common.loadSecrets('admin')` no exige `egress_mediator`, y `ps -q` de `VerifyClosed` no crea `lumaescommercial_egresskey` (`PS_Q_RC=0`).

## 2. Incompatibilidad real detectada en el overlay Compose (`HALLAZGO-OP-01`)

Aunque **`drain-status` es 100% compatible sin `AddEgress`**, el overlay **`compose.commercial.close-3c.yaml` (al igual que `identity-3c.yaml`) presenta un defecto bloqueante al usarse en `Up` y `TunnelUp` antes de `AddEgress`**:

- En [`compose.commercial.yaml`](../../../../../infrastructure/docker/compose.commercial.yaml), el servicio `egress` **no existe** (vive solo en [`compose.commercial.egress.yaml`](../../../../../infrastructure/docker/compose.commercial.egress.yaml) con `profiles: [egress]`).
- [`compose.commercial.close-3c.yaml`](../../../../../infrastructure/docker/compose.commercial.close-3c.yaml) define `services.egress.image: lumaescommercial:3c-close-01` **sin declarar `profiles: [egress]`**.
- Como `commercial-control.ps1 -Action Up` (`line 139`) y `-Action TunnelUp` (`line 209`) usan `$composeArgs` (**sin `compose.commercial.egress.yaml`**), Docker Compose crea un servicio huérfano `lumaescommercial-egress-1` sin perfil (`cmd=["node"]`, `mounts=[]`, conectado a una nueva red puente no interna `lumaescommercial_default`), que finaliza inmediatamente con `Exited (0)` y hace fallar `docker compose ... up -d --wait` (`rc=1`, `container lumaescommercial-egress-1 exited (0)`).
- Cumpliendo las **Secciones `16`, `29` y `36`**, no se modificaron los YAML ni se eludió el controlador; se detuvo `TunnelUp` y la Etapa 2 documentando este impedimento concreto.
