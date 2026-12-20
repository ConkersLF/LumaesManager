# Guía definitiva del propietario · `F10.2B.3B` (Primera autorización OAuth real)

> [!CAUTION]
> **No ejecutar durante `F10.2B.3A.1`.** Este procedimiento se aplicará únicamente cuando el propietario autorice expresamente iniciar `F10.2B.3B`. Todos los comandos fueron validados para **Windows PowerShell 5.1** sobre `D:\Desarrollo\LumaesManager`.

> [!NOTE]
> **Notas importantes de compatibilidad PowerShell 5.1 y orden real:**
> 1. Ejecute cada script directamente en su consola PowerShell 5.1 (no envuelva invocaciones con `2>$null` cuando `$ErrorActionPreference = 'Stop'`).
> 2. **`InstallClientSecret` se ejecuta antes de `AddEgress` y `EgressUp`** (orden verificado): evita la advertencia inofensiva `Found orphan containers (lumaescommercial-egress-1)` porque `commercial-provision.ps1 -Action InstallClientSecret` invoca Compose sin el overlay de egress. *(Si por algún motivo necesitara reejecutar `InstallClientSecret` después de `EgressUp`, también funciona, ignorando el aviso).*
> 3. **Actualización selectiva de imagen auditada:** Actualmente `lumaescommercial` corre la imagen pre-3A (`dce3dbb91591`). Al seguir los pasos siguientes, `egress`, `api` y `web` pasan a la imagen auditada **`lumaescommercial:2a` (`sha256:e703a7966c10d1726bb23140c13e1f7e1fb391ae58b853e381d67ca6f3181871`) sin reiniciar `receiver`, `postgres`, `redis`, `proxy` ni `connector`.**

---

## Paso 1 · Verificación previa del estado comercial

```powershell
Set-Location D:\Desarrollo\LumaesManager
.\scripts\commercial-control.ps1 -Action Status -ProjectName lumaescommercial
.\scripts\commercial-control.ps1 -Action VerifyClosed -ProjectName lumaescommercial
docker inspect lumaescommercial:2a --format "Id={{.Id}} Created={{.Created}}"
```

Confirme:
- `0` puertos publicados (`Ports={}` en `api`, `web`, `proxy`, `receiver`, `connector`), `ML_MODE=PREPARACION`.
- `Id=sha256:e703a7966c10d1726bb23140c13e1f7e1fb391ae58b853e381d67ca6f3181871`. *(Si difiere, reconstruir con `docker build -f infrastructure/commercial/Dockerfile -t lumaescommercial:2a .`).*

---

## Paso 2 · Tratamiento seguro de `lumaescommercial_egresskey` (con autorización previa)

Inspeccione que el volumen continúe vacío, sin etiquetas y sin contenedores adjuntos:

```powershell
docker ps -a --filter volume=lumaescommercial_egresskey
docker volume inspect lumaescommercial_egresskey
docker run --rm --pull=never --network none --read-only --mount type=volume,src=lumaescommercial_egresskey,dst=/inspect,readonly,volume-nocopy --entrypoint node lumaescommercial:2a -e "console.log(JSON.stringify(require('fs').readdirSync('/inspect')))"
```

Si devuelve `0` contenedores, `Labels: null` y `[]` (vacío), elimínelo de forma segura para que `AddEgress` lo recree con etiquetas Compose limpias:

```powershell
docker volume rm lumaescommercial_egresskey
```

*(Nota: si decide conservarlo vacío sin borrar, `AddEgress` también funciona con `rc=0`, mostrando únicamente el warning `external: true`).*

---

## Paso 3 · Instalación privada del Client Secret (entrada segura sin eco)

```powershell
.\scripts\commercial-provision.ps1 -Action InstallClientSecret -ProjectName lumaescommercial
.\scripts\commercial-provision.ps1 -Action VerifyClientSecret -ProjectName lumaescommercial
```

- Introduzca manualmente el **Client Secret** real de la aplicación `1932960715884204` cuando lo solicite `Read-Host -AsSecureString` (nunca en chat, archivos ni argumentos CLI).
- Verifique la salida `CLIENT_SECRET_OK`.

---

## Paso 4 · Aprovisionamiento aditivo mediante `AddEgress`

```powershell
.\scripts\commercial-provision.ps1 -Action AddEgress -ProjectName lumaescommercial
.\scripts\commercial-provision.ps1 -Action VerifyEgress -ProjectName lumaescommercial
```

Este paso crea llaves/certificados mTLS de `egress`, crea el rol mínimo `egress_mediator` y aplica `guard_v3.sql` (`auth_windows`, `api_audit`, `consume_egress_call`) sin detener ni reiniciar `receiver` ni `postgres`. Verifique `EGRESS_FILES_OK`.

---

## Paso 5 · Despliegue del mediador mediante `EgressUp`

```powershell
.\scripts\commercial-control.ps1 -Action EgressUp -ProjectName lumaescommercial
```

Inicia `lumaescommercial-egress-1` y conecta `api` usando la imagen `lumaescommercial:2a` actualizada en `ML_MODE=PREPARACION`, **sin reiniciar `receiver` ni `postgres`**.

---

## Paso 6 · Recreación selectiva de servicios actualizados (`web` y `api`)

Asegure que **`web`** (además de `api` y `egress`) ejecute la imagen auditada `e703a796...` sin reiniciar `receiver`, `postgres`, `redis`, `proxy` ni `connector`:

```powershell
docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml -f infrastructure/docker/compose.commercial.windows.yaml -f infrastructure/docker/compose.commercial.egress.yaml -f infrastructure/docker/compose.commercial.egress.windows.yaml --profile prepare --profile egress up -d --no-deps --force-recreate --wait api web
.\scripts\commercial-control.ps1 -Action VerifyClosed -ProjectName lumaescommercial
docker inspect lumaescommercial-api-1 lumaescommercial-web-1 lumaescommercial-egress-1 --format "{{.Name}} Image={{.Image}} StartedAt={{.State.StartedAt}}"
```

Confirme que los tres reportan `sha256:e703a7966c10d1726bb23140c13e1f7e1fb391ae58b853e381d67ca6f3181871`.

---

## Paso 7 · Apertura de `AUTORIZACION_PUNTUAL`

```powershell
.\scripts\commercial-control.ps1 -Action OpenAuthWindow -WindowTtlSec 600 -ProjectName lumaescommercial
```

Confirme la salida JSON con `mode: "AUTORIZACION_PUNTUAL"`, `generation: 1` y `expiresAt` (`10` minutos; rango permitido `60` a `900` s). `receiver` y `postgres` permanecen sin reinicio.

---

## Paso 8 · Autorización humana mediante navegador

1. En su navegador autenticado mediante **Cloudflare Access**, abra:
   `https://manager.lumaes.store/integracion/mercadolibre`
2. Inicie sesión con `user=OWNER` y su contraseña `OWNER`.
3. Verifique que la pantalla muestre **Autorizar puntual** (`#btn-start`) y pulse ese botón.
4. En Mercado Libre México (`auth.mercadolibre.com.mx`), inicie sesión estrictamente con la **cuenta vendedora esperada** configurada en `lumaescommercial` y apruebe los permisos solicitados.
5. Tras el callback en `https://api.lumaes.store/auth/mercadolibre/callback`, el navegador redirigirá a `https://manager.lumaes.store/integracion/mercadolibre/continue`. Pulse **Continuar en Lumaes** y, cuando el panel muestre el botón **Confirmar canje**, púlselo una sola vez.

---

## Paso 9 · Validación exacta del Seller ID

En `https://manager.lumaes.store/integracion/mercadolibre`, confirme que la interfaz muestre exactamente:
- Título (`#view-title`): **`Cuenta en cuarentena · Identidad validada`**
- Detalle (`#view-detail`): **`Identidad validada (<SELLER_ID_ESPERADO>). Credenciales en cuarentena. Sin conexión comercial activa.`**
- El botón de inicio ya no está activo porque el presupuesto de la ventana quedó consumido (`token_calls = 1`, `me_calls = 1`).

---

## Paso 10 · Confirmación técnica de tokens `held` (sin exponer secretos)

Verifique mediante `CloseAuthWindow` en el siguiente paso (que imprime `"heldFlows": <N>`) o consulte únicamente conteo y metadatos públicos de auditoría en la base de datos **`quarantine`** (esquema SQL `public`):

```powershell
# Opcional solo lectura (nunca consultar columna tokens en consola):
docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml -f infrastructure/docker/compose.commercial.windows.yaml run --no-deps --rm -T --entrypoint node migrate -e "const {loadSecrets,db}=require('/workspace/commercial/common.cjs');const b=loadSecrets('admin');const p=db('postgres',b.postgres);Promise.all([p.query(\"SELECT status,identity_id,scope,generation FROM public.flows WHERE status='held'\"),p.query('SELECT status,token_calls,me_calls,close_reason FROM public.auth_windows ORDER BY opened_at DESC LIMIT 1')]).then(([f,w])=>{console.log(JSON.stringify({held:f.rows,window:w.rows}));return p.end();});"
```

Confirme `status: 'held'`, `identity_id` exacto como texto igual al Seller ID esperado, y `scope` conteniendo `read` y `offline_access` (p. ej. `offline_access read write` o `read offline_access`).

---

## Paso 11 · Cierre normal `CloseAuthWindow`

```powershell
.\scripts\commercial-control.ps1 -Action CloseAuthWindow -ProjectName lumaescommercial
.\scripts\commercial-control.ps1 -Action VerifyClosed -ProjectName lumaescommercial
```

Confirme la salida JSON `{"mode":"PREPARACION","generation":1,"stopped":false,"heldFlows":1}` (conserva intactos los tokens en cuarentena y no incrementa `generation`).

---

## Paso 12 · Pausa de egreso mediante `EgressDown`

*(Si detectó un error en pasos anteriores, capture primero los logs de `egress` según el Paso 15 antes de remover el contenedor).* Cuando la autorización haya quedado confirmada en `PREPARACION`:

```powershell
docker logs lumaescommercial-egress-1 --timestamps
.\scripts\commercial-control.ps1 -Action EgressDown -ProjectName lumaescommercial
.\scripts\commercial-control.ps1 -Action VerifyClosed -ProjectName lumaescommercial
```

---

## Paso 13 · Verificación de cero operaciones comerciales adicionales

Compruebe en `public.api_audit` (base `quarantine`, esquema `public`) que únicamente existan la llamada `oauth_exchange` y `users_me` esperadas, con `0` llamadas a ventas (`/orders`), mensajería (`/messages`) ni renovaciones (`refresh_token`):

```powershell
docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml -f infrastructure/docker/compose.commercial.windows.yaml run --no-deps --rm -T --entrypoint node migrate -e "const {loadSecrets,db}=require('/workspace/commercial/common.cjs');const b=loadSecrets('admin');const p=db('postgres',b.postgres);p.query('SELECT id,operation,method,normalized_path,http_status,block_reason,duration_ms,created_at FROM public.api_audit ORDER BY id').then(r=>{console.log(JSON.stringify(r.rows));return p.end();});"
```

---

## Paso 14 · Respaldo cifrado posterior a OAuth

**Importante:** Mantenga `lumaescommercial` activo en `PREPARACION` al respaldar tras `AddEgress` (use ruta absoluta fuera de `D:\Desarrollo\LumaesManager` y clave independiente separada del archivo `.box`). Puede usar `commercial-backup-wizard.ps1` o los comandos directos de `commercial-backup.ps1`:

```powershell
# Genere una clave nueva (43 caracteres base64url) y guárdela en su gestor/caja fuerte externa:
.\scripts\commercial-backup.ps1 -Action GenerateKey -ProjectName lumaescommercial

# Respalde a ruta externa nueva (ajuste fecha/nombre a uno inexistente):
.\scripts\commercial-backup.ps1 -Action Backup -ProjectName lumaescommercial -DestinationPath "C:\Respaldos\lumaescommercial-post-oauth-20261218.box"

# Verifique integridad autenticada y descifrado real de tokens held en BD temporal aislada:
.\scripts\commercial-backup.ps1 -Action Verify -ProjectName lumaescommercial -DestinationPath "C:\Respaldos\lumaescommercial-post-oauth-20261218.box"
```

Confirme la salida `restored restore_<...> <heldFlows> <noticesCount> format=2 ... mode=PREPARACION gen=1`. Guarde una copia externa cifrada en Google Drive conservando la clave de recuperación en lugar separado.

---

## Paso 15 · Procedimiento ante errores

1. **Antes de ejecutar `EgressDown`**, guarde los logs sin secretos de `egress` y `api`:
   ```powershell
   docker logs lumaescommercial-egress-1 --timestamps
   docker logs lumaescommercial-api-1 --tail 100 --timestamps
   ```
2. Ejecute `.\scripts\commercial-control.ps1 -Action CloseAuthWindow -ProjectName lumaescommercial` para regresar a `PREPARACION` sin cortar el receptor de webhooks.
3. Inspeccione `public.api_audit` (Paso 13) y el estado de `flows`:
   - `access_denied`: propietario canceló en Mercado Libre; no hay tokens; puede abrirse una ventana nueva si desea reintentar.
   - `identity_mismatch`: autorizó con cuenta de Mercado Libre equivocada; revoque en esa cuenta externa antes de reintentar con la cuenta correcta.
   - `scope_missing` / `scope_unexpected` / `scope_invalid` / `refresh_token_missing`: tokens rechazados antes de custodiar; revise configuración DevCenter de app `1932960715884204` y revoque externamente en la cuenta ML si quedó autorización activa sin custodia local.
   - `audit_db_unavailable`: PostgreSQL falló al validar/registrar auditoría; restaure salud de PostgreSQL (`up -d --wait postgres` / revise discos) antes de reintentar.

---

## Paso 16 · Procedimiento ante canje incierto (`uncertain`)

- **Nunca reintente ni recargue repetidamente el `code` de autorización.** El `code` OAuth es de un solo uso y cualquier fallo tras consumir el presupuesto bloquea la ventana actual (`token_calls = 1`).
- Proceda así:
  1. Capture logs de `lumaescommercial-egress-1` y `lumaescommercial-api-1` (Paso 15).
  2. Ejecute `CloseAuthWindow` (regresa a `PREPARACION`).
  3. Verifique con la consulta de solo lectura del Paso 10 si existe algún flujo `status = 'held'`.
  4. Si `held` está vacío (`0`), considere probable que Mercado Libre haya emitido autorización sin custodia local utilizable: entre a **Mercado Libre -> Mi cuenta -> Seguridad -> Aplicaciones conectadas** con la cuenta vendedora esperada y revoque manualmente **Lumaes Manager** antes de abrir una nueva ventana puntual en `F10.2B.3B`.

---

## Paso 17 · Procedimiento de revocación

Distinga según su necesidad operativa:
- **Revocación local de la autorización actual manteniendo `generation = 1` y sesiones:** En ventana `AUTORIZACION_PUNTUAL` abierta (incluso tras consumirse), pulse **Revocar** (`#btn-revoke`) en `/integracion/mercadolibre`, y luego ejecute `CloseAuthWindow` y `EgressDown`. *(Esto borra `tokens` en `flows`, no revoca en servidores de Mercado Libre).*
- **Corte total de emergencia (`EmergencyStop`):**
  ```powershell
  .\scripts\commercial-control.ps1 -Action EmergencyStop -ProjectName lumaescommercial
  ```
  Detiene `connector` y `egress`, incrementa `generation`, fija `stopped=true, mode='DESHABILITADO'`, revoca `auth_windows`, revoca todas las sesiones y borra toda custodia local de `flows`.
- **Revocación externa en Mercado Libre:** Siempre que descarte definitivamente tokens locales (p. ej. tras `uncertain`, `#btn-revoke` o `EmergencyStop`), revoque también la aplicación **Lumaes Manager** desde la configuración de aplicaciones conectadas de la cuenta vendedora en Mercado Libre México.
