# F10.2B.2B · Aprovisionamiento privado en Windows (sin secretos en chat ni historial)

En Windows no existe intérprete nativo de Python para ejecutar `operator.py` directamente desde consola host; en su lugar se implementó [commercial-provision.ps1](file:///D:/Desarrollo/LumaesManager/scripts/commercial-provision.ps1) sobre el mismo contenedor Linux [provision.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/provision.cjs) (conservando `operator.py` portable para Linux con `--defer-client` añadido).

## 1. Diferimiento seguro del `Client Secret` hasta `F10.2B.3`

- Por seguridad mínima de privilegios, **no se necesita** introducir el `Client Secret` real de la aplicación `1932960715884204` durante `F10.2B.2B` (`PREPARACION`).
- **Mecanismo implementado y verificado (`provision.cjs` + `common.cjs` + `oauth.cjs`):**
  1. Cuando `deferClient: true` y `lab=false`, `provision.cjs` omite crear `/keys/api/client` y registra `"client_deferred": true` dentro de `api/config` y `admin/config`.
  2. `common.loadSecrets('api')` valida explícitamente que **si falta `api/client`**: solo puede arrancar cuando `cfg.client_deferred === true && cfg.lab === false` **y** `ML_MODE` sea exactamente `PREPARACION` o `DESHABILITADO`.
  3. En `AUTORIZACION_PUNTUAL` o sin `client_deferred: true` (por ejemplo pérdida accidental del archivo), `common.cjs` y `oauth.coordinator(...)` **fallan cerrado** (`closed`).
  4. Posteriormente en `F10.2B.3`, `-Action InstallClientSecret` ejecuta `provision.cjs set-client` con bandera exclusiva `O_CREAT | O_EXCL` (`flag: 'wx'`, `mode: 0400`, `uid: 1000`), validando además que no coincida con claves `pkce` o `vault_keys` e impidiendo sobrescribir un secreto ya instalado.

## 2. Permisos POSIX y verificación en contenedor Linux

En Windows NTFS los permisos `chmod 0400` del host no equivalen a aislamiento multiusuario POSIX; por ello todos los secretos generados se escriben directamente dentro de volúmenes Linux de Docker Desktop con usuario y modo reales verificados por kernel Linux:

- `/keys/api/config`, `/keys/api/vault_keys`, `/keys/api/client` (cuando exista): **`1000:1000 0400`**.
- `/keys/tunnel/proxy.crt` y `/keys/tunnel/tunnel.json`: **`65532:65532 0400`** (legible únicamente por el usuario `nonroot` de `cloudflared`; sin `proxy/key` ni `proxy/config`).
- `/keys/pg/pass` y `/keys/redis/users`: **`0:0 0444`** de arranque bootstrap.
- Prueba real comprobada en contenedor aislado (`test-deferred-provision.cjs`): exit `0` confirmando `DEFERRED_PREPARACION_OK`, `DEFERRED_AUTH_BLOCKED_OK`, `SET_TUNNEL_NO_OVERWRITE_OK`, `LATE_CLIENT_BIND_OK`, `SET_CLIENT_NO_OVERWRITE_OK`.

## 3. Higiene estricta de consola en PowerShell Windows

- Lectura con `Read-Host -AsSecureString` (sin eco visual) + extracción transitoria mediante `Marshal.SecureStringToBSTR` con `ZeroFreeBSTR` en bloque `finally`.
- Tubería `stdin` configurada en UTF-8 sin BOM (`[System.Text.UTF8Encoding]::new($false)`) para evitar corrupción de caracteres no ASCII bajo Windows PowerShell 5.1.
- Cero paso de secretos por argumentos CLI, variables de entorno ni archivos temporales dentro del repositorio.
