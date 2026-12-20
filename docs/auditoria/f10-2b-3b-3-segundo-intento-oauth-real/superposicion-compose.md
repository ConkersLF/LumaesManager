# Superposición Docker Compose conservada

Dado que los manifiestos base del repositorio conservan la referencia a la imagen anterior, se verificó primero la inexistencia del archivo de superposición (`EXISTS=False`) y se creó la superposición local prevista por Codex sin sobrescribir configuraciones existentes:

- **Ruta local:** `%LOCALAPPDATA%\Lumaes-3B2A-override.yaml` (`C:\Users\chuyn\AppData\Local\Lumaes-3B2A-override.yaml`)
- **Contenido verificado:**
  ```yaml
  services:
    api: {image: lumaescommercial:f10-2b-3b-2a, pull_policy: never}
    web: {image: lumaescommercial:f10-2b-3b-2a, pull_policy: never}
    egress: {image: lumaescommercial:f10-2b-3b-2a, pull_policy: never}
  ```

## Validación de resolución efectiva

Se validó mediante `docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml -f infrastructure/docker/compose.commercial.windows.yaml -f infrastructure/docker/compose.commercial.egress.yaml -f infrastructure/docker/compose.commercial.egress.windows.yaml -f $env:LOCALAPPDATA\Lumaes-3B2A-override.yaml --profile prepare --profile egress config --images` que únicamente `api`, `web` y `egress` apuntan a `lumaescommercial:f10-2b-3b-2a`, mientras `proxy` y `receiver` permanecen en su imagen base previa.

## Requisito operativo para transiciones futuras

Se utilizó `-ExtraComposeFiles @($ov)` en todas las transiciones (`EgressUp`, `OpenAuthWindow`, `CloseAuthWindow`, `EgressDown`) y en el despliegue selectivo de `api` y `web`. El archivo se conserva intacto tras finalizar `F10.2B.3B.3`.

> **Advertencia obligatoria:** Cualquier futura recreación que utilice `scripts/commercial-control.ps1` (`OpenAuthWindow`, `CloseAuthWindow`, `EgressUp`, `EgressDown`) o `docker compose up` sobre `lumaescommercial` sin incluir `-ExtraComposeFiles @($ov)` (hasta que se publique una nueva imagen remediada en los manifiestos base) revertiría `api`, `web` y `egress` a la etiqueta anterior `lumaescommercial:2a`.
