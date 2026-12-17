# F10.2B.2B · Aislamiento total respecto a testing, desarrollo y entornos del propietario

Evaluación verificada en manifiestos y ejecución real de que el despliegue `lumaescommercial` no comparte estado, identidad, secretos, red ni puertos con ningún otro servicio.

## 1. Matriz de separación entre entornos

| Dimensión | Testing / Auditoría (`lumaf12local`, `lumaaudit141`, `lumaui102`) | Ensayo comercial (`lumb2aprivate`) | Producción inicial (`lumaescommercial`) |
|---|---|---|---|
| **Base de datos** | `lumaes_test` (con 18 migraciones, `f131`, `f132`, datos sintéticos F12) | `quarantine` (esquema propio `schema.sql`, `748` avisos sintéticos) | **Volumen `lumaescommercial_pgdata` limpio** (`0` ventas, `0` flujos, `0` avisos) |
| **Redis** | Propio por proyecto + colas BullMQ | Independiente `lumb2aprivate_redisdata` | **Independiente `lumaescommercial_redisdata`** (ACL `~flow:* ~prepare:*`, `--save ""`, sin persistencia en disco) |
| **Claves y secretos** | `private.env` + `.local/*` (testing) | Volúmenes `lumb2aprivate_*` con `lab=true`, app `7007` | **CSPRNG independientes** generados en volumen cerrado, `lab=false`, app `1932960715884204` |
| **Redes Docker** | `10.247.115`–`141` (`134` protegido para `lumaf12local`) | `10.247.142.0/24` (todas `internal: true`) | **`10.247.145.0/24`** (9 redes `internal: true`; solo `connector` usa `tunnel_out` cuando se habilita explícitamente) |
| **Puerto host / Túnel** | `127.0.0.1:3450` / `3447` (`Guacamole` usa `cloudflared` → `rem.lumaes.store`) | Cero puertos host / sin túnel | **Cero puertos host** (`ports={}`); futuro túnel dedicado **`lumaes-commercial`** |
| **Credencial OWNER** | Cuentas ficticias en `admin.private.json` | Clave temporal sintética (`admin/trial`) | **Contraseña privada exclusiva >= 20 chars** introducida por propietario sin guardar copia en disco ni `trial` |

## 2. Invariantes confirmados en la composición definitiva

- **Sin reutilización prohibida:** no se importan datos ni claves de `lumaf12local`, `lumaaudit141`, `lumb2aprivate` ni respaldos del propietario; no existen extensiones F13 (`Operational*`), `WireMock`, `oauthfake` ni `seed` sintético dentro de `compose.commercial.yaml`.
- **MarketConnection y egreso cerrados:** `packages/database/prisma/migrations/202612120003_market_connections/migration.sql` conserva íntegra `CONSTRAINT market_disabled CHECK(kind='contract')`; `APP_ENV=commercial` y `ML_MODE=PREPARACION` prohíben cualquier arranque con `FRONTEND_TEST`, `SIM_KEY` o variables de testing (`server.cjs` líneas 168–175).
- **Red de `connector` aislada:** al habilitar [compose.commercial.tunnel.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.tunnel.yaml), el contenedor `cloudflared` accede únicamente a `edge` (`https://proxy:8443`) y `tunnel_out`, siendo físicamente imposible alcanzar PostgreSQL (`data`/`inbox`/`paneldb`), Redis (`cache`), `api` o `receiver` saltándose `proxy`.
