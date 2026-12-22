# Estado comercial protegido, respaldos y continuidad (`lumaescommercial`)

Verificación ejecutada por inspección no destructiva el `2026-12-20` sin modificar contenedores, volúmenes, claves ni bases de datos comerciales.

## 1. Estado actual verificado de `lumaescommercial`

| Control ejecutado | Evidencia observada |
|---|---|
| **Contenedores y perfiles** | `7/7` activos vía `compose.commercial.yaml`, `compose.commercial.windows.yaml` y `compose.commercial.tunnel.yaml`: `api`, `web`, `proxy`, `receiver` (`lumaescommercial:2a`, `healthy`, `ML_MODE=PREPARACION`), `postgres` (`postgres:18-bookworm`, `healthy`), `redis` (`redis:7.4-alpine`, `healthy`) y `connector` (`cloudflare/cloudflared@sha256:4955524aeaa379e154023d5a027c250f7b35041a2e7e950cf13f144bc9b9c5ba`). |
| **`VerifyClosed` (`commercial-control.ps1`)** | Cero puertos publicados en Windows (`Ports={}` en servicios app/proxy/connector; puertos internos únicamente en red Docker) y `Mode=PREPARACION` verificado en `api`, `web`, `receiver` y `proxy`. |
| **`Client Secret` (`VerifyClientSecret`)** | Falla esperada (`exit 1`: `Client Secret no instalado o invalido en /keys/api/client`), acreditando **`Client Secret` diferido**. |
| **Volúmenes y mediador `egress`** | `10` volúmenes presentes (`admin`, `apikey`, `pgdata`, `pgkey`, `proxykey`, `receiverkey`, `redisdata`, `rediskey`, `tunnelkey`, `webkey`). **`lumaescommercial_egresskey` no existe** y `compose.commercial.egress.yaml` no está cargado. |
| **Integridad de política desplegada** | SHA-256 de `/workspace/commercial/scope-policy.cjs` dentro de `lumaescommercial-api-1` igual al del repositorio (`3fc53084eefc8810f7df0d734dc7808cbe377708bafc31f8d5ce6f699655d639`). |
| **Túnel Cloudflare comercial** | `lumaescommercial-connector-1` reporta `4` conexiones QUIC registradas (`connIndex = 0,1,2,3`). |
| **Acceso a PostgreSQL comercial** | Protegido mediante autenticación SCRAM-SHA-256 (`fe_sendauth: no password supplied` ante intento sin credenciales); no se solicitó contraseña ni se consultó `flows.scope`. |

## 2. Distinción respecto al estado histórico anterior al formateo

- Durante `F10.2B.3B.2` y `3B.3` (`17-18` de diciembre, antes del formateo de Windows), existieron `2` flujos `rejected` (`scope_invalid`, `scope_unexpected`) y `4` registros en `public.api_audit` dentro de la instalación previa.
- Tras el formateo de `C:`, **la nueva instancia del 20 de diciembre fue aprovisionada limpiamente (`PREPARACION`, generación `1`) sin rehidratar el respaldo del 17 de diciembre** (`PROJECT_STATUS.md:13`; además aquel respaldo era ya previo a los dos intentos reales). En consecuencia, **no debe asumirse** que los `2` flujos históricos ni las `4` filas de auditoría del 17-18 existan en la base `quarantine` actual, y tampoco deben reconstruirse artificialmente.

## 3. Verificación documental de respaldos, custodia y energía Windows

*(Sin abrir archivos `.box` ni leer o imprimir contenido de claves privadas.)*

| Elemento | Ubicación y metadatos observados | Estado y riesgo pendiente |
|---|---|---|
| **Respaldo del 17 de diciembre** | `D:\RespaldosLumaes\lumaescommercial-prep-20261217-155000.box` (`1595` B, `2026-12-17`) | Verificado históricamente en `format=2`, `PREPARACION`, gen `1`, `client_deferred`, `0` flujos, `0` `api_audit`. Conservado en disco. |
| **Nuevo respaldo del 20 de diciembre** | `D:\RespaldosLumaes\lumaescommercial-prep-20261220-123135.box` (`1595` B, `2026-12-20`) | Documentado en `PROJECT_STATUS.md` / `HANDOFF.md` como verificado al crearlo y desde disco en `format=2`, gen `1`, `PREPARACION` *(no abierto en esta auditoría por regla de Sección 20)*. |
| **Llaves y credencial de túnel en `C:`** | `C:\Users\Conkers\.lumaes-custodia\` (`2` archivos `KeyLumaesManager-*.txt` de `105` B [`13/12`] y `133` B [`17/12`] + credencial JSON de túnel [`161` B, `20/12`]; copias antiguas en `D:\` retiradas) | ACL NTFS restringida solo al propietario actual (`DESKTOP-A57VN67\Conkers:(OI)(CI)(F)`), separada de los `.box` de `D:`. **Pendiente crítico:** respaldar estas llaves y el JSON de túnel en medio externo cifrado/gestor fuera de `C:`, y separar el JSON del túnel de las llaves de respaldo. *(Nota: el respaldo del 20-dic no generó un tercer archivo `KeyLumaesManager-20261220.txt` visible en esa carpeta, presumiblemente reutilizando la llave de `20261217` o custodia aparte; no se investigó el contenido.)* |
| **Artefactos de rescate en `Documents\Codex`** | `rescate.tar` retirado; `LumaesManager-20261220.bundle` (`27.28 MB`) conservado fuera del repo | Correcto y excluido por `.gitignore`. |
| **Energía AC Windows (`powercfg`)** | `STANDBYIDLE = 0x00000000` y `HIBERNATEIDLE = 0x00000000` | Configurado en cero para evitar suspensión en corriente alterna. |
| **Infraestructura ajena y labs sintéticos** | `postgresql`, `jboss`, `guacamole`, `cloudflared` (`rem.lumaes.store`), `lumaui102` (`running(7)`), `lumaaudit155` (`exited(7)`), `lumaes-manager-test-f03` (`exited(7)`) | Intactos; `lumaaudit155` fue devuelto a reposo tras las pruebas de auditoría. |
