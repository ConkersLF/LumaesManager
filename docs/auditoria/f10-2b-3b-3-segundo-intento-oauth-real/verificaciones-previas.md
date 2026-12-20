# Verificaciones previas al despliegue (`Bloque inicial · Secciones 9 a 13`)

Todas las comprobaciones previas se ejecutaron en modo solo lectura sobre `D:\Desarrollo\LumaesManager` antes de aplicar cambios:

## 1. Workspace, repositorio e infraestructura base

- **Raíz efectiva:** `D:\Desarrollo\LumaesManager` (`git rev-parse --show-toplevel` = `D:/Desarrollo/LumaesManager`).
- **Checkpoint preservado:** `checkpoint-f10-2b-prepublicacion-comercial` en commit `d663dafeca42dd5b4b6214a7779bf5c6a30de5d3`, conservando íntegros todos los cambios posteriores de `F10.2B.2B` a `F10.2B.3B.2A`.

## 2. Controles de infraestructura y scripts comerciales

| Comprobación | Resultado observado |
|---|---|
| `commercial-control.ps1 -Action Status` | 7 servicios activos, `TUNNEL_REGISTERED_CONNECTIONS=4` |
| `commercial-control.ps1 -Action VerifyClosed` | Cero puertos comerciales publicados al host, `ML_MODE=PREPARACION` |
| `commercial-provision.ps1 -Action VerifyClientSecret` | `CLIENT_SECRET_OK` |
| `commercial-provision.ps1 -Action VerifyEgress` | `EGRESS_FILES_OK` |

No se ejecutaron `Provision`, `AddEgress`, reinstalación de secreto ni regeneración de claves.

## 3. Línea base histórica en PostgreSQL (`Show-LumaesOAuthSummary` previa)

| Tabla / Consulta | Estado previo verificado |
|---|---|
| `installation` | `mode = 'PREPARACION'`, `generation = 1`, `stopped = false` |
| `flows` | 1 fila histórica del primer intento: `status = 'rejected'`, `reason = 'scope_invalid'`, `custody = false` |
| `auth_windows` | 1 fila histórica (`f7b6179f-f5bb-410d-ba22-26f40aa4658d`): `status = 'consumed'`, `token_calls = 1`, `me_calls = 0`, `close_reason = 'exchange_scope_invalid'` |
| `api_audit` | **`max(id) = 2`** (`id=1` en `03:03:19.320Z` `egress_mediator` HTTP `200`; `id=2` en `03:03:19.324Z` `oauth` HTTP `200`) |

## 4. Respaldo previo disponible

- `D:\RespaldosLumaes\lumaescommercial-prep-20261217-155000.box` (`1595` bytes).
- Copia externa confirmada en `G:\Mi unidad\RespaldosLumaes\lumaescommercial-prep-20261217-155000.box` (`1595` bytes).
