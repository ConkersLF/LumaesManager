# F10.2B.3B.2 · Verificaciones previas (Bloque A)

Ejecutadas en `D:\Desarrollo\LumaesManager` antes de cualquier modificación sobre `lumaescommercial`, siguiendo pasos 1 y 2 de [`procedimiento-despliegue.md`](../f10-2b-3b-1-verificacion-operativa/procedimiento-despliegue.md).

| Verificación | Resultado observado |
|---|---|
| **Docker engine & workspace** | `D:\Desarrollo\LumaesManager`, `ServerVersion=29.9.2 OSType=linux`, checkpoint `d663dafeca42dd5b4b6214a7779bf5c6a30de5d3` intacto. |
| **`Status` y `VerifyClosed`** | Exit `0`: `0` puertos publicados al host, `ML_MODE=PREPARACION`, `6` servicios `healthy`, `connector` `Up 4 hours`. |
| **Túnel Cloudflare (`connector`)** | `TUNNEL_REGISTERED_CONNECTIONS=4` (`dfw08`, `qro02`, `qro02`, `dfw06`). |
| **Configuración `docker compose config --quiet`** | Exit `0` con overlays base, Windows, túnel y egress. |
| **Hash Compose de `postgres`** | Config=`a28914effffe9ac2f5848a4ff732202cd329cc42a54b99101c1dd8c792035bc4` · Label=`a28914effffe9ac2f5848a4ff732202cd329cc42a54b99101c1dd8c792035bc4` · **`MATCH=True`**. |
| **Imagen auditada `lumaescommercial:2a`** | `sha256:e703a7966c10d1726bb23140c13e1f7e1fb391ae58b853e381d67ca6f3181871` (`Created=2026-12-18T00:58:52.19404729Z`). Coincidencia verificada de archivos locales y dentro de `/workspace/commercial/`. |
| **Contenedores antes del despliegue** | `api`, `web`, `receiver`, `proxy` en pre-3A `sha256:dce3dbb91591...`; `api` con `client_deferred: true`, `hasClientFile: false`, `app: "1932960715884204"`, `lab: false`. |
| **Base PostgreSQL (`BEGIN READ ONLY -> ROLLBACK`)** | `version=1`, `generation=1`, `stopped=false`, `mode='PREPARACION'`, `lab=false`, `flows=0`, `held=0`, `permissions=0`, `notices=0`, `api_audit=0`, `journal=0`, `has_auth_windows=false`. |
| **Volumen `lumaescommercial_egresskey`** | Existe (`CreatedAt=2026-12-17T23:42:51Z`, `Labels=null`), `0` contenedores asociados, montaje solo lectura `EGRESSKEY_FILES=[]`. |
| **Respaldo previo disponible (metadatos)** | `lumaescommercial-prep-20261217-155000.box` presente en `D:\RespaldosLumaes\` y `G:\Mi unidad\RespaldosLumaes\` (`1595` bytes cada uno, `2026-12-17T21:50:50Z`). |
