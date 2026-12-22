# Coherencia de Compose y protección contra degradación (`Sección 20` y `Sección 27`)

Se comprobó mediante `docker compose config --format json` y análisis de los scripts `.ps1` y [`guia-operativa-corregida.md`](../guia-operativa-corregida.md) la coherencia efectiva del overlay candidato.

## 1. Resolución efectiva de `compose.commercial.close-3c.yaml`

| Overlay aplicado | `provision`, `migrate`, `web`, `proxy`, `receiver`, `api`, `egress` | `LUMAES_IDENTITY_REVIEW` en `api` y `egress` |
|---|---|---|
| Base + Windows + Egress + `compose.commercial.close-3c.yaml` | Los `7` servicios resuelven exactamente a `lumaescommercial:3c-close-01` | `''` (desactivada por defecto en todos) |
| Combinado con `compose.commercial.identity-3c.review.yaml` | Los `7` servicios permanecen en `lumaescommercial:3c-close-01` | `'candidate-3c'` simétrico únicamente en `api` y `egress` |

## 2. Guardas y hallazgo menor en scripts auxiliares (`HALLAZGO-CT-03`)

- [`scripts/commercial-control.ps1`](../../../../../scripts/commercial-control.ps1) (`124-125`): comprueba homogeneidad entre los `7` servicios, impide retroceder a `:2a` ante contenedores candidatos previos, valida igualdad simétrica de `LUMAES_IDENTITY_REVIEW` y exige estrictamente **`$parity.Image -cne 'lumaescommercial:3c-close-01'`**.
- **Deriva detectada en `commercial-backup.ps1` y `commercial-provision.ps1`:** ambos scripts (`commercial-backup.ps1:70`, `commercial-provision.ps1:73` y los mensajes de error en `commercial-control.ps1:80,83`) conservan mensajes pidiendo `compose.commercial.identity-3c.yaml` (`lumaescommercial:3c-identity-remediacion-02`) y no bloquean el uso de `remediacion-02` si el operador pasa `identity-3c.yaml` cuando aún no existen contenedores `:3c-close-01` activos en ese proyecto (como ocurre hoy con `lumaescommercial`, detenido en `:2a`). Mientras las acciones de control (`Up`/`EgressUp`/`OpenAuthWindow`/`CloseAuthWindow`) rechazarán `identity-3c.yaml`, `Backup`/`Verify`/`InstallClientSecret`/`AddEgress` aceptarían `remediacion-02` si se suministrara ese YAML por error. No constituye un defecto bloqueante si se sigue `guia-operativa-corregida.md`, pero conviene alinear dichos checks a `:3c-close-01` antes del despliegue.

## 3. Revisión de `guia-operativa-corregida.md` (`Sección 27`)

La guía operativa revisada exige correctamente `compose.commercial.close-3c.yaml`, `lumaescommercial:3c-close-01` (verificando además su ID `sha256:05f0b7...` antes de promover), prohíbe `AllowLegacy2A` y mezclar con `remediacion-02`, obliga a conservar vivos `API`/`Egress`/`Web` ante `CLOSED_PENDING_RECONCILIATION` o `UNCERTAIN_REQUIRES_REVIEW`, exige revisión SQL/auditoría externa y código de salida `0` en `CLOSED_AND_RECONCILED` antes de `EgressDown` y respaldo cifrado posterior, sin inventar resoluciones automáticas ni repetir consentimientos.
