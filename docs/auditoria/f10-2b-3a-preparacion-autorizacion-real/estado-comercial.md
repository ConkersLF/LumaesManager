# Estado comercial efectivo · `lumaescommercial`

**Fecha de verificación (solo lectura posterior a la regresión final):** 2026-12-17T23:48Z  
**Resultado global:** Instalación comercial viva **intacta y cerrada** en `ML_MODE=PREPARACION`.

## 1. Inventario de contenedores y puertos

- Total de contenedores activos en el host: **`34`** (`27` servicios preexistentes del propietario incluyendo `rem.lumaes.store` / `Guacamole` / `lumaf12local` / `lumaes-manager` / `lumaui102`, más **`7`** contenedores de `lumaescommercial`).
- Todos los entornos de auditoría (`lumaaudit119`–`lumaaudit146`, incluyendo `lumaaudit141`) permanecieron detenidos tras las pruebas (`stop`).
- Verificación ejecutada con `scripts/commercial-control.ps1 -Action VerifyClosed -ProjectName lumaescommercial`:

| Contenedor | Servicio | Puertos publicados al host | Modo verificado |
|---|---|---|---|
| `lumaescommercial-api-1` | `api` | `Ports={}` (ninguno) | `PREPARACION` (`APP_ENV=commercial`) |
| `lumaescommercial-web-1` | `web` | `Ports={}` (ninguno) | `PREPARACION` (`APP_ENV=commercial`) |
| `lumaescommercial-receiver-1` | `receiver` | `Ports={}` (ninguno) | `PREPARACION` (`APP_ENV=commercial`) |
| `lumaescommercial-proxy-1` | `proxy` | `Ports={}` (ninguno) | `PREPARACION` (`APP_ENV=commercial`) |
| `lumaescommercial-connector-1` | `connector` | `Ports={}` (ninguno) | `INFRA_INTERNA` |
| `lumaescommercial-postgres-1` | `postgres` | `{"5432/tcp":null}` (solo interna) | `INFRA_INTERNA` |
| `lumaescommercial-redis-1` | `redis` | `{"6379/tcp":null}` (solo interna) | `INFRA_INTERNA` |

## 2. Estado de base de datos `quarantine` y secretos

Consulta ejecutada en modo solo lectura sobre `lumaescommercial-postgres-1`:

- `mode`: `PREPARACION`
- `stopped`: `false` (`STOP` no activado; `generation = 1`)
- `checksum`: prefijo `37Uij2VTEub9Q8B4...` (esquema + `guard.sql` v2 intacto; `guard_v3.sql` NO aplicada aún sobre `lumaescommercial`)
- `notices`: **`0`**
- `flows`: **`0`**
- `permissions`: **`0`**
- `journal`: **`0`**
- `api_audit`: **`0`**
- `panel_sessions` activas (`NOT revoked`): **`2`** (correspondientes a la validación PC + móvil de `F10.2B.2B`; no otorgan autoridad de egreso ni de autorización)
- Presencia de `/run/secrets/client` en `lumaescommercial-api-1`: **`CLIENT_EXISTS=false`** (`Client Secret` diferido)
- Servicio `egress`: **aún no desplegado** en `lumaescommercial` (planificado para `F10.2B.3B` tras autorización del propietario).

## 3. Volúmenes existentes en `lumaescommercial`

- Volúmenes operativos aprovisionados intactos: `lumaescommercial_pgdata`, `lumaescommercial_pgkey`, `lumaescommercial_redisdata`, `lumaescommercial_rediskey`, `lumaescommercial_admin`, `lumaescommercial_webkey`, `lumaescommercial_proxykey`, `lumaescommercial_apikey`, `lumaescommercial_receiverkey`, `lumaescommercial_tunnelkey`.
- Hallazgo colateral observado: al verificar la ausencia de `egresskey` mediante `docker run -v lumaescommercial_egresskey:/e:ro`, Docker creó el volumen vacío sin etiquetas (`Labels: null`, creado `2026-12-17T23:42:51Z`). Por restricción de no eliminar volúmenes sin autorización, se conservó vacío y se detalla su remediación en [`pendientes.md`](./pendientes.md).
