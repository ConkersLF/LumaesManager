# Compatibilidad con Windows PowerShell 5.1

Todos los scripts operativos del entorno comercial (`scripts/commercial-provision.ps1`, `scripts/commercial-backup.ps1`, `scripts/commercial-control.ps1`, `scripts/commercial-host-inventory.ps1`, `scripts/commercial-quota-test.ps1`) están diseñados y probados para ejecutarse directamente en **Windows PowerShell 5.1 nativo (`powershell.exe` 5.1.26100)** sin exigir la instalación de PowerShell 7.

## Reglas verificadas y aplicadas

1. **Sin argumentos con comillas dobles incrustadas hacia ejecutables nativos**:
   - Se comprobó mediante búsqueda en `scripts/commercial-*.ps1` que toda invocación a `docker`, `docker compose`, `node` y `cloudflared` utiliza arreglos explícitos de argumentos (`@composeArgs`) y plantillas JSON (`--format '{{json .Config.Labels}}'`) interpretadas luego con `ConvertFrom-Json`, evitando el defecto de pérdida de comillas de PowerShell 5.1.
   - El subcomando `check-tunnel` reemplazó el uso de `sh -c` en `commercial-control.ps1`.
2. **Saneamiento de BOM UTF-8 en tuberías (`stdin`) hacia Linux/Docker**:
   - Tanto `admin.cjs` como `provision.cjs` aplican `readStdinJson()` eliminando `\uFEFF` inicial antes de `JSON.parse`.
   - Adicionalmente, `commercial-backup.ps1` y `commercial-provision.ps1` configuran `$OutputEncoding`, `[Console]::InputEncoding` y `[Console]::OutputEncoding` con `UTF8Encoding($false)`.
3. **Captura segura de `stderr` bajo `$ErrorActionPreference = 'Stop'`**:
   - Las llamadas donde un código de salida no cero es parte esperada del flujo de diagnóstico (`docker volume inspect ... 2>$null`, `docker compose ... stop 2>$null`) temporalmente bajan `$ErrorActionPreference` a `'Continue'` dentro de un bloque `try/finally` y validan explícitamente `$LASTEXITCODE`.
4. **Captura segura de salida estándar multilínea**:
   - En `commercial-backup.ps1`, el resultado de `docker ... migrate backup` o `verify` se normaliza con `(@($boxRaw) -join '').Trim()` para evitar fallos cuando PowerShell 5.1 devuelve un `Object[]` de líneas.
5. **Secretos únicamente por entrada segura en memoria**:
   - Uso estricto de `Read-Host ... -AsSecureString`, decodificación temporal por `Marshal::SecureStringToBSTR`, limpieza inmediata con `ZeroFreeBSTR` y `[GC]::Collect()`, sin registrar valores en línea de comandos ni variables de entorno.
6. **Nota honesta sobre el arnés legado F12**:
   - Los scripts históricos `scripts/audit-f12.ps1` y `scripts/frontend-testing.ps1` pertenecen al laboratorio F12 (encabezado `# PowerShell 7` y llamadas `--format '{{index ... "..."}}'`). Durante las regresiones en este equipo se ejecutaron con el binario `pwsh.exe` preexistente en caché sin modificar el arnés histórico salvo la exclusión de `--tmpfs` en `suite`/`test`. Para toda operación comercial en Windows, el propietario utiliza únicamente `powershell.exe` 5.1.
