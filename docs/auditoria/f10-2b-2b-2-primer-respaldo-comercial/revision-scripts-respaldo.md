# Revisión técnica de los scripts de respaldo, control y recuperación

Se inspeccionaron de línea a línea `scripts/commercial-backup.ps1`, `scripts/commercial-provision.ps1`, `scripts/commercial-control.ps1`, `infrastructure/commercial/admin.cjs`, `infrastructure/commercial/provision.cjs`, `infrastructure/commercial/common.cjs`, `infrastructure/commercial/operator.py`, `infrastructure/commercial/verify-provision.cjs` e `infrastructure/docker/compose.commercial*.yaml`.

## 1. Hallazgos corregidos en F10.2B.2B.2

### Hallazgo 1 (Alto — bloqueante en Windows PowerShell 5.1): BOM UTF-8 en `stdin` hacia Docker
- **Origen**: En PowerShell 5.1, canalizar una cadena (`$payload | docker ...`) incluso con `[System.Text.UTF8Encoding]::new($false)` puede emitir el preámbulo `0xEF 0xBB 0xBF` (`\uFEFF`) por el descriptor estándar hacia el contenedor Linux, provocando `SyntaxError` en `JSON.parse(fs.readFileSync(0, 'utf8'))`.
- **Corrección**: Se implementó `readStdinJson()` en `admin.cjs` y `provision.cjs` con `.replace(/^\uFEFF/, '')` antes de `JSON.parse`. Verificado en ejecución real con `powershell.exe` 5.1 sin error en `backup`, `verify`, `rehydrate`, `provision` ni `restore`.

### Hallazgo 2 (Medio): Fuga de bases temporales `restore_*` tras `verify`
- **Origen**: `admin.cjs` creaba `CREATE DATABASE restore_<16hex> TEMPLATE template0` al verificar un respaldo y la dejaba residente en PostgreSQL (se observaron `5` bases históricas heredadas en `lumb2aprivate-postgres-1`).
- **Corrección**: Bloque `finally` externo con `createdTempDb` en `admin.cjs` que cierra la conexión de trabajo y ejecuta `DROP DATABASE IF EXISTS <database>` antes de salir. Comprobado en ensayo sintético: la cantidad de bases tras `Verify` regresa exactamente a la previa.

### Hallazgo 3 (Medio): Envolvente sin manifiesto de compatibilidad ni metadatos saneados en `verify`
- **Origen**: El formato `v1` cifraba `format: 2`, `config`, `dump`, `vault_keys` y `pkce`, pero no incluía un subobjeto `manifest` con `backup_version`, estado `client_deferred`, `mode`, `generation`, `stopped` y lista explícita de tablas; tampoco mostraba en `verify` dichos metadatos saneados.
- **Corrección**: `admin.cjs backup` incluye `manifest` dentro de la envolvente autenticada y `verify`/`rehydrate` validan su coherencia sin romper retrocompatibilidad con respaldos v2 previos sin `manifest`.

### Hallazgo 4 (Medio): Regla de ruta repositorio y preflight tardío en `commercial-backup.ps1`
- **Origen**:
  1. `StartsWith($repo)` bloqueaba erróneamente rutas hermanas con prefijo compartido (por ejemplo, `D:\Desarrollo\LumaesManager-Respaldos`).
  2. No se validaban rutas relativas/parcialmente enraizadas (`[System.IO.Path]::IsPathRooted` + detección `X:sin_barra`).
  3. La verificación de escritura ocurría después de pedir la clave al usuario.
  4. Faltaban verificación explícita de `AvailableFreeSpace` y limpieza si fallaba la escritura de un archivo recién creado.
- **Corrección**: `Assert-ExternalDestination` normaliza con barra final `repoPrefix`, exige ruta absoluta completa, añade `Test-WritableDestination` previo a `Read-RecoveryKey`, une la salida de Docker con `@($boxRaw) -join ''`, comprueba espacio libre en unidades `X:\` y elimina únicamente un archivo recién abierto (`$createdFile = $true`) ante error de E/S, sin permitir nunca sobrescribir archivos existentes (`FileMode::CreateNew`).

### Hallazgo 5 (Medio): `$ErrorActionPreference = 'Stop'` y `sh -c` en scripts de control y verificación
- **Origen**: En PowerShell 5.1, un comando nativo con `2>$null` y código distinto de cero o `stderr` puede abortar como `NativeCommandError` cuando `$ErrorActionPreference = 'Stop'`; además, `commercial-control.ps1 -Action TunnelUp` usaba `--entrypoint sh -c`.
- **Corrección**: Bloques `try { $ErrorActionPreference = 'Continue'; ... } finally { $ErrorActionPreference = $prevEap }` alrededor de `docker volume inspect` (`commercial-provision.ps1`) y `stop` opcionales (`commercial-control.ps1`), y nuevo subcomando `node /workspace/commercial/provision.cjs check-tunnel` invocado con argumentos separados.

### Hallazgo 6 (Alto — detectado al levantar Paso 4 `VerifyClosed`): recorte de comillas en `VerifyClosed` y asistentes `.bat`/`.ps1`
- **Origen**: En `scripts/commercial-control.ps1` (`VerifyClosed`), `docker inspect -f '{{...eq . "ML_MODE=PREPARACION"}}'` fallaba silenciosamente en PowerShell 5.1 por pérdida de comillas (`template: :1: bad character U+003D '='`) dejando `$ports` vacío y mostrando éxito falso. Adicionalmente, en Windows 11, el propietario solicitó un lanzador `.bat` guiado para no ejecutar comandos largos a mano.
- **Corrección**:
  - `VerifyClosed` ahora usa `docker inspect --format '{{json .}}'` + `ConvertFrom-Json`, verifica código de salida no nulo, prohíbe `HostPort` en todos los contenedores y exige `ML_MODE=PREPARACION` y `APP_ENV=commercial` en `api`, `web`, `receiver` y `proxy`.
  - Se añadieron `scripts/respaldar-lumaes-comercial.bat` y `scripts/commercial-backup-wizard.ps1` (usando `VerifyProvision` en reposo de 1 contenedor y `VerifyClosed` cuando el perfil `prepare` ya está arriba).

## 2. Componentes reutilizados sin sustitución

- **`operator.py`**: se conserva íntegro para entornos Linux/VPS futuros (`provision`, `backup`, `verify`, `rehydrate`, `upgrade_v2`, `stop`, `trial`); en Windows el punto de entrada autorizado y validado es `scripts/commercial-backup.ps1`.
- **`verify-provision.cjs` y `VerifyProvision`**: reutilizados íntegramente tras la entrega `F10.2B.2B.1` de Codex.
- **`common.cjs` (`seal` / `open` / `sealKey` / `openKey` / `validateRing`)**: se conserva el mecanismo criptográfico AES-256-GCM sin cambios en primitivas ni claves.
