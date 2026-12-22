# Coherencia de imágenes Docker y protección anti-degradación (`HALLAZGO-01`)

## 1. Problema acreditado

En el overlay previo [`infrastructure/docker/compose.commercial.identity-3c.yaml`](../../../../infrastructure/docker/compose.commercial.identity-3c.yaml) únicamente `api` y `egress` apuntaban a la candidata 3C, dejando `migrate`, `provision`, `web`, `proxy` y `receiver` en `lumaescommercial:2a`. Además, [`scripts/commercial-backup.ps1`](../../../../scripts/commercial-backup.ps1) carecía del parámetro `-ExtraComposeFiles` y [`scripts/commercial-provision.ps1`](../../../../scripts/commercial-provision.ps1) fijaba literalmente `'lumaescommercial:2a'` al verificar secretos.

## 2. Corrección de composición Compose

- [`infrastructure/docker/compose.commercial.identity-3c.yaml`](../../../../infrastructure/docker/compose.commercial.identity-3c.yaml) define explícitamente `lumaescommercial:3c-identity-remediacion-02` para todos los servicios Node de la pista comercial: `provision`, `migrate`, `web`, `proxy`, `receiver`, `api` y `egress`, preservando inalterados los digests fijados de `postgres`, `redis` y `connector`.
- **No autoactivación:** El overlay base **no** define `LUMAES_IDENTITY_REVIEW`. Desplegar la imagen candidata conserva la política `strict-classic` por defecto.
- La activación simétrica experimental reside exclusivamente en el overlay separado [`infrastructure/docker/compose.commercial.identity-3c.review.yaml`](../../../../infrastructure/docker/compose.commercial.identity-3c.review.yaml).

## 3. Verificación ejecutable en scripts PowerShell

| Script | Mecanismo implementado | Comportamiento verificado |
| :--- | :--- | :--- |
| [`commercial-backup.ps1`](../../../../scripts/commercial-backup.ps1) | `-ExtraComposeFiles`, `-AllowLegacy2A`, `Assert-BackupCompositionSafety` | Resuelve `docker compose config --format json` para `provision`, `migrate`, `api`, `web`, `proxy` (y `egress` si presente). Exige una única imagen compartida. Bloquea `Backup`/`Verify`/`Rehydrate` si se omite el overlay (`lumaescommercial:2a`) salvo `-AllowLegacy2A` expreso, e impide `-AllowLegacy2A` si existe cualquier contenedor candidato en el proyecto. |
| [`commercial-control.ps1`](../../../../scripts/commercial-control.ps1) | `-ExtraComposeFiles` propagado a `$composeArgs` y `$egressArgs`, `-AllowLegacy2A`, `Assert-ControlCompositionParity` | Exige imagen única coherente en los 7 servicios Node en `Up`, `EgressUp`, `OpenAuthWindow` y `CloseAuthWindow`; valida simetría de imagen y `LUMAES_IDENTITY_REVIEW` en `VerifyClosed`; verifica por `docker inspect` posrecreación en `OpenAuthWindow`. |
| [`commercial-provision.ps1`](../../../../scripts/commercial-provision.ps1) | `-AllowLegacy2A`, `Resolve-ProvisionCompositionParity` | Elimina el literal fijo `lumaescommercial:2a` en `Test-SecretVolumePermissions` (`VerifyProvision`, `InstallClientSecret`, `InstallTunnelJson`) sustituyéndolo por la imagen validada de la composición activa. |

## 4. Pruebas de validación

- `docker compose ... config --images` verificó los `7` servicios Node resueltos en `lumaescommercial:3c-identity-remediacion-02`.
- En `run-e2e-rem02.ps1`, las invocaciones reales de `commercial-backup.ps1 -Action Verify` y `commercial-control.ps1 -Action OpenAuthWindow` sin `-ExtraComposeFiles` fallaron cerradas con `"Overlay candidato requerido"`.
- Análisis AST nativo de PowerShell 5.1 (`System.Management.Automation.Language.Parser::ParseFile`) y regresión estática en `commercial-environment.test.ts` (`18 passed` locales en Windows y `52/52` completos en Linux `lumaaudit155`).
