# Asistente interactivo de respaldo comercial cifrado (Windows PowerShell 5.1).
# Delega toda validacion y captura de claves en memoria a commercial-provision.ps1 y commercial-backup.ps1.
param(
  [string]$ProjectName = 'lumaescommercial',
  [string[]]$ExtraComposeFiles = @()
)

$ErrorActionPreference = 'Stop'
if ($ProjectName -cnotmatch '^[a-z0-9][a-z0-9_-]*$') { throw 'Proyecto Compose invalido.' }

$repo = Split-Path $PSScriptRoot
if ($ExtraComposeFiles.Count -eq 0) {
  $defaultClose = Join-Path $repo 'infrastructure\docker\compose.commercial.close-3c.yaml'
  if (Test-Path -LiteralPath $defaultClose -PathType Leaf) {
    $ExtraComposeFiles = @($defaultClose)
  }
}
$provScript = Join-Path $PSScriptRoot 'commercial-provision.ps1'
$ctrlScript = Join-Path $PSScriptRoot 'commercial-control.ps1'
$bkpScript = Join-Path $PSScriptRoot 'commercial-backup.ps1'
if (-not (Test-Path -LiteralPath $provScript -PathType Leaf) -or
    -not (Test-Path -LiteralPath $ctrlScript -PathType Leaf) -or
    -not (Test-Path -LiteralPath $bkpScript -PathType Leaf)) {
  throw 'Faltan scripts comerciales requeridos.'
}

Write-Host '============================================================================' -ForegroundColor Cyan
Write-Host "  LUMAES MANAGER - RESPALDO COMERCIAL CIFRADO ($ProjectName)" -ForegroundColor Cyan
Write-Host '============================================================================' -ForegroundColor Cyan
Write-Host ''
Write-Host '[1/4] Verificando estado integro de la instalacion comercial...' -ForegroundColor White
$runningCount = (@(& docker ps -q --filter "label=com.docker.compose.project=$ProjectName")).Count
if ($runningCount -gt 1) {
  & powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File $ctrlScript -Action VerifyClosed -ProjectName $ProjectName -ExtraComposeFiles $ExtraComposeFiles
  if ($LASTEXITCODE -ne 0) {
    throw 'Verificacion previa de estado comercial fallo. No se realizaron respaldos ni cambios.'
  }
} elseif ($runningCount -eq 1) {
  $baseFile = Join-Path $repo 'infrastructure\docker\compose.commercial.yaml'
  $winFile = Join-Path $repo 'infrastructure\docker\compose.commercial.windows.yaml'
  $cArgs = @('compose', '-p', $ProjectName, '-f', $baseFile, '-f', $winFile)
  foreach ($f in $ExtraComposeFiles) { if (-not [string]::IsNullOrWhiteSpace($f)) { $cArgs += @('-f', $f) } }
  $drainOut = '{}' | & docker @($cArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'drain-status'))
  if ($LASTEXITCODE -ne 0 -or ($drainOut -join '') -notmatch '"mode"\s*:\s*"PREPARACION"') {
    throw 'Verificacion previa de estado comercial en PostgreSQL fallo. No se realizaron respaldos ni cambios.'
  }
} else {
  & powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File $provScript -Action VerifyProvision -ProjectName $ProjectName -ExtraComposeFiles $ExtraComposeFiles
  if ($LASTEXITCODE -ne 0) {
    throw 'Verificacion previa de estado comercial fallo. No se realizaron respaldos ni cambios.'
  }
}

Write-Host ''
Write-Host '[2/4] Unidades disponibles actualmente en este equipo:' -ForegroundColor White
Get-Volume | Where-Object DriveLetter |
  Select-Object DriveLetter, DriveType, FileSystemType, @{n='LibreGB';e={[math]::Round($_.SizeRemaining/1GB,2)}} |
  Format-Table -AutoSize

Write-Host 'Nota: Para cierre completo de F10.2B.2B.2, sube o copia el archivo .box generado'
Write-Host '      fuera de esta PC (nube privada, NAS, otro equipo o memoria USB).'
Write-Host '      Si hoy no tienes USB, puedes generarlo primero en D:\RespaldosLumaes'
Write-Host '      y luego subir UNICAMENTE el archivo .box a tu almacenamiento remoto.'
Write-Host ''

$destInput = Read-Host 'Carpeta destino [Enter = D:\RespaldosLumaes, o escribe SALIR]'
if ($null -eq $destInput) { exit 0 }
$destDir = $destInput.Trim().Trim('"')
if ($destDir -ieq 'SALIR') {
  Write-Host 'Operacion cancelada por el usuario. No se realizaron cambios.' -ForegroundColor Yellow
  exit 0
}
if ([string]::IsNullOrWhiteSpace($destDir)) { $destDir = 'D:\RespaldosLumaes' }
if ($destDir -match '^[A-Za-z]:$') { $destDir += '\' }

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$destFile = [System.IO.Path]::Combine($destDir, "$ProjectName-prep-$stamp.box")

Write-Host ''
Write-Host 'Archivo de respaldo previsto:'
Write-Host "  $destFile" -ForegroundColor Green
Write-Host ''
Write-Host 'Contenido incluido en este archivo .box (cifrado AES-256-GCM):'
Write-Host '  - Base PostgreSQL quarantine (tablas comerciales vigentes, incluyendo auth_windows si egress fue aprovisionado)'
Write-Host '  - Llavero criptografico versionado (vault_keys) y material pkce'
Write-Host '  (La clave de 43 caracteres NO se guarda en el .box; los secretos locales de runtime quedan fuera del archivo)'
Write-Host ''
Write-Host 'Selecciona como proporcionaras la clave de recuperacion:'
Write-Host '  [1] Primera vez: generar clave nueva de 43 caracteres y luego respaldar'
Write-Host '  [2] Ya tengo mi clave de 43 caracteres guardada en mi gestor de contrasenas'
Write-Host '  [0] Cancelar sin cambios'
Write-Host ''

$choiceRaw = Read-Host 'Opcion [1/2/0]'
$choice = if ($null -eq $choiceRaw) { '' } else { $choiceRaw.Trim() }
if ($choice -eq '0' -or $choice -eq '') {
  Write-Host 'Operacion cancelada por el usuario. No se realizaron cambios.' -ForegroundColor Yellow
  exit 0
}
if ($choice -notin '1', '2') {
  Write-Host '[ERROR] Opcion invalida. Selecciona 1, 2 o 0.' -ForegroundColor Red
  exit 1
}

if ($choice -eq '1') {
  Write-Host ''
  Write-Host '----------------------------------------------------------------------------' -ForegroundColor Yellow
  Write-Host 'IMPORTANTE DE SEGURIDAD:' -ForegroundColor Yellow
  Write-Host '  1. Copia la clave de 43 caracteres en tu gestor de contrasenas o boveda'
  Write-Host '     SEPARADA del archivo .box.'
  Write-Host '  2. NO tomes captura de pantalla ni guardes un .txt junto al respaldo.'
  Write-Host '----------------------------------------------------------------------------' -ForegroundColor Yellow
  Write-Host ''
  & powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File $bkpScript -Action GenerateKey -ProjectName $ProjectName -ExtraComposeFiles $ExtraComposeFiles
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo generar la clave de recuperacion.' }
  Write-Host ''
  [void](Read-Host 'Cuando hayas guardado la clave aparte, presiona Enter para limpiar la pantalla y respaldar')
  try { Clear-Host } catch {}
}

Write-Host '============================================================================' -ForegroundColor Cyan
Write-Host '[3/4] Generando y autoverificando respaldo cifrado...' -ForegroundColor Cyan
Write-Host '      Cuando pida la clave (sin eco): pega tu clave de 43 caracteres'
Write-Host '      (clic derecho o Ctrl+V) y presiona Enter. Es normal que no se vea texto.'
Write-Host '============================================================================' -ForegroundColor Cyan
Write-Host ''

& powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File $bkpScript -Action Backup -DestinationPath $destFile -ProjectName $ProjectName -ExtraComposeFiles $ExtraComposeFiles
if ($LASTEXITCODE -ne 0) { throw 'No se pudo generar el archivo de respaldo.' }

while ($true) {
  Write-Host ''
  Write-Host '============================================================================' -ForegroundColor Cyan
  Write-Host '[4/4] Verificando lectura en frio del archivo guardado en disco...' -ForegroundColor Cyan
  Write-Host '      Pega nuevamente la misma clave de 43 caracteres (sin eco) y Enter.'
  Write-Host '============================================================================' -ForegroundColor Cyan
  Write-Host ''
  & powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File $bkpScript -Action Verify -DestinationPath $destFile -ProjectName $ProjectName -ExtraComposeFiles $ExtraComposeFiles
  if ($LASTEXITCODE -eq 0) { break }

  Write-Host ''
  Write-Host "[AVISO] La verificacion en frio fallo. El archivo exportado permanece en: $destFile" -ForegroundColor Yellow
  $retry = Read-Host 'Deseas reintentar Verify con ese archivo ahora? [S/N]'
  if ($retry -notmatch '^[sS]') { throw 'Verificacion del respaldo no confirmada.' }
}

$info = Get-Item -LiteralPath $destFile
Write-Host ''
Write-Host '============================================================================' -ForegroundColor Green
Write-Host '  RESPALDO COMPLETO Y VERIFICADO CORRECTAMENTE' -ForegroundColor Green
Write-Host '============================================================================' -ForegroundColor Green
Write-Host "  Archivo: $($info.FullName)"
Write-Host "  Tamano:  $($info.Length) bytes"
Write-Host ''
Write-Host '  SIGUIENTE PASO OBLIGATORIO PARA CUSTODIA EXTERNA:' -ForegroundColor Yellow
Write-Host '  Sube o copia UNICAMENTE ese archivo .box fuera de esta computadora'
Write-Host '  (nube cifrada, NAS u otro dispositivo). Nunca guardes tu clave de'
Write-Host '  43 caracteres en el mismo lugar donde subas el .box.'
Write-Host '============================================================================' -ForegroundColor Green
Write-Host ''

$openExp = Read-Host 'Abrir la carpeta en el Explorador para subir o copiar el .box ahora? [S/N]'
if ($openExp -match '^[sS]') {
  Start-Process -FilePath 'explorer.exe' -ArgumentList @("/select,`"$($info.FullName)`"")
}
exit 0
