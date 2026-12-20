# Control operativo seguro de lumaescommercial (Windows + Docker Desktop).
# Conserva los volumenes existentes en cada parada y exige configuracion explicita para habilitar el tunel.
param(
  [ValidateSet('Status', 'Up', 'Down', 'EmergencyStop', 'VerifyClosed', 'TunnelUp', 'TunnelDown', 'EgressUp', 'EgressDown', 'OpenAuthWindow', 'CloseAuthWindow')]
  [string]$Action = 'Status',
  [string]$ProjectName = 'lumaescommercial',
  [int]$WindowTtlSec = 600,
  [bool]$WithWindowsSubnets = $true,
  [string[]]$ExtraComposeFiles = @()
)

$ErrorActionPreference = 'Stop'
if ($ProjectName -cnotmatch '^[a-z0-9][a-z0-9_-]*$') { throw 'Invalid Compose project.' }
$repo = Split-Path $PSScriptRoot
$baseFile = Join-Path $repo 'infrastructure\docker\compose.commercial.yaml'
$winFile = Join-Path $repo 'infrastructure\docker\compose.commercial.windows.yaml'
$tunFile = Join-Path $repo 'infrastructure\docker\compose.commercial.tunnel.yaml'
$egressFile = Join-Path $repo 'infrastructure\docker\compose.commercial.egress.yaml'
$egressWinFile = Join-Path $repo 'infrastructure\docker\compose.commercial.egress.windows.yaml'

$composeArgs = @('compose', '-p', $ProjectName, '-f', $baseFile)
if ($WithWindowsSubnets) { $composeArgs += @('-f', $winFile) }
$egressArgs = $composeArgs + @('-f', $egressFile)
if ($WithWindowsSubnets) { $egressArgs += @('-f', $egressWinFile) }
foreach ($extraFile in $ExtraComposeFiles) {
  if (-not [string]::IsNullOrWhiteSpace($extraFile)) {
    $composeArgs += @('-f', $extraFile)
    $egressArgs += @('-f', $extraFile)
  }
}

switch ($Action) {
  'Status' {
    & docker @($composeArgs + @('--profile', 'prepare', '--profile', 'tunnel', 'ps', '-a'))
    exit $LASTEXITCODE
  }
  'Up' {
    & docker @($composeArgs + @('--profile', 'prepare', 'up', '-d', '--wait'))
    if ($LASTEXITCODE -ne 0) { throw 'Error iniciando entorno comercial en PREPARACION.' }
    Write-Host 'Entorno comercial arriba en aislamiento interno (sin puertos publicados ni tunel).' -ForegroundColor Green
  }
  'Down' {
    & docker @($composeArgs + @('-f', $tunFile, '-f', $egressFile) + $(if ($WithWindowsSubnets) { @('-f', $egressWinFile) } else { @() }) + @('--profile', 'prepare', '--profile', 'tunnel', '--profile', 'egress', '--profile', 'install', 'down'))
    if ($LASTEXITCODE -ne 0) { throw 'Error deteniendo entorno comercial.' }
    Write-Host 'Contenedores detenidos conservando todos los volumenes.' -ForegroundColor Yellow
  }
  'EmergencyStop' {
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try { & docker @($composeArgs + @('-f', $tunFile, '--profile', 'prepare', '--profile', 'tunnel', 'stop', 'connector')) 2>$null | Out-Null } finally { $ErrorActionPreference = $prevEap }
    $ErrorActionPreference = 'Continue'
    try { & docker @($egressArgs + @('--profile', 'prepare', '--profile', 'egress', 'stop', 'egress')) 2>$null | Out-Null } finally { $ErrorActionPreference = $prevEap }
    '{}' | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'stop'))
    if ($LASTEXITCODE -ne 0) { throw 'Fallo el comando STOP en PostgreSQL.' }
    $ErrorActionPreference = 'Continue'
    try { & docker @($composeArgs + @('--profile', 'prepare', 'stop', 'proxy', 'web', 'api')) 2>$null | Out-Null } finally { $ErrorActionPreference = $prevEap }
    Write-Host 'STOP de emergencia aplicado: tunel y egress detenidos, generation incrementado, flows y sesiones revocados.' -ForegroundColor Red
  }
  'VerifyClosed' {
    $containers = & docker @($composeArgs + @('-f', $tunFile, '-f', $egressFile) + $(if ($WithWindowsSubnets) { @('-f', $egressWinFile) } else { @() }) + @('--profile', 'prepare', '--profile', 'tunnel', '--profile', 'egress', 'ps', '-q'))
    if (-not $containers) { throw 'No hay contenedores activos para verificar.' }
    foreach ($id in $containers) {
      $raw = & docker inspect --format '{{json .}}' $id
      if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($raw)) { throw "Fallo docker inspect para $id" }
      $info = $raw | ConvertFrom-Json
      $svc = $info.Config.Labels.'com.docker.compose.service'
      $portsJson = $info.NetworkSettings.Ports | ConvertTo-Json -Compress
      if ($portsJson -match '"HostPort"\s*:\s*"\d+"') { throw "Puerto host inesperado publicado en $($info.Name)" }
      if ($svc -in @('api', 'web', 'receiver', 'proxy', 'egress')) {
        if (-not ($info.Config.Env -contains 'ML_MODE=PREPARACION') -or -not ($info.Config.Env -contains 'APP_ENV=commercial')) {
          throw "Ambiente inesperado en $($info.Name)"
        }
        $modeLabel = 'PREPARACION'
      } else {
        $modeLabel = 'INFRA_INTERNA'
      }
      Write-Host "  $($info.Name) ($svc) -> Ports=$portsJson Mode=$modeLabel"
    }
    Write-Host 'Cero puertos publicados y ML_MODE=PREPARACION verificados.' -ForegroundColor Green
  }
  'TunnelUp' {
    $checkArgs = $composeArgs + @('run', '--no-deps', '--rm', '--entrypoint', 'node', '-T', 'provision', '/workspace/commercial/provision.cjs', 'check-tunnel')
    & docker @checkArgs
    if ($LASTEXITCODE -ne 0) { throw 'Faltan o tienen permisos incorrectos /keys/tunnel/proxy.crt o /keys/tunnel/tunnel.json. Ejecuta commercial-provision.ps1 -Action InstallTunnelJson.' }

    $valArgs = @('compose', '-p', $ProjectName, '-f', $baseFile, '-f', $winFile, '-f', $tunFile, '--profile', 'prepare', '--profile', 'tunnel', 'run', '--no-deps', '--rm', '-T', '--entrypoint', 'cloudflared', 'connector', 'tunnel', '--config', '/etc/cloudflared/config.yml', 'ingress', 'validate')
    & docker @valArgs
    if ($LASTEXITCODE -ne 0) { throw 'Validacion de reglas ingress en tunnel.yml fallo.' }

    $idArgs = $composeArgs + @('run', '--no-deps', '--rm', '--entrypoint', 'node', '-T', 'provision', '/workspace/commercial/provision.cjs', 'tunnel-id')
    $tunnelIdRaw = & docker @idArgs
    $tunnelId = (@($tunnelIdRaw) -join '').Trim()
    if ($LASTEXITCODE -ne 0 -or $tunnelId -notmatch '^[0-9a-f-]{36}$') { throw 'No se pudo obtener TunnelID valido de /keys/tunnel/tunnel.json.' }

    $env:LUMAES_TUNNEL_ID = $tunnelId
    try {
      & docker @($composeArgs + @('-f', $tunFile, '--profile', 'prepare', '--profile', 'tunnel', 'up', '-d', '--wait'))
      if ($LASTEXITCODE -ne 0) { throw 'No se pudo iniciar connector.' }
    } finally {
      Remove-Item env:LUMAES_TUNNEL_ID -ErrorAction SilentlyContinue
    }
    Write-Host 'Conector lumaes-commercial activo conectando unicamente proxy:8443 por red privada.' -ForegroundColor Green
  }
  'TunnelDown' {
    & docker @($composeArgs + @('-f', $tunFile, '--profile', 'prepare', '--profile', 'tunnel', 'stop', 'connector'))
    if ($LASTEXITCODE -ne 0) { throw 'Error deteniendo conector Cloudflare.' }
    & docker @($composeArgs + @('-f', $tunFile, '--profile', 'prepare', '--profile', 'tunnel', 'rm', '-f', 'connector'))
    if ($LASTEXITCODE -ne 0) { throw 'Error removiendo conector Cloudflare.' }
    Write-Host 'Tunel detenido y removido sin tocar datos ni servicios internos.' -ForegroundColor Yellow
  }
  'EgressUp' {
    & docker @($egressArgs + @('run', '--no-deps', '--rm', '-T', '--entrypoint', 'node', 'provision', '/workspace/commercial/provision.cjs', 'check-egress'))
    if ($LASTEXITCODE -ne 0) { throw 'Falta aprovisionar egress (ejecuta AddEgress).' }
    & docker @($egressArgs + @('--profile', 'prepare', '--profile', 'egress', 'up', '-d', '--no-deps', '--wait', 'egress'))
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo iniciar servicio egress.' }
    & docker @($egressArgs + @('--profile', 'prepare', '--profile', 'egress', 'up', '-d', '--no-deps', '--wait', 'api'))
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo conectar api con egress.' }
    Write-Host 'Mediador de egreso activo en PREPARACION sin reiniciar receiver ni postgres.' -ForegroundColor Green
  }
  'EgressDown' {
    & docker @($egressArgs + @('--profile', 'prepare', '--profile', 'egress', 'stop', 'egress'))
    if ($LASTEXITCODE -ne 0) { throw 'Error deteniendo mediador egress.' }
    & docker @($egressArgs + @('--profile', 'prepare', '--profile', 'egress', 'rm', '-f', 'egress'))
    if ($LASTEXITCODE -ne 0) { throw 'Error removiendo contenedor egress.' }
    Write-Host 'Mediador de egreso pausado conservando custodia y base PostgreSQL intactas.' -ForegroundColor Yellow
  }
  'OpenAuthWindow' {
    if ($WindowTtlSec -lt 60 -or $WindowTtlSec -gt 900) { throw 'WindowTtlSec debe estar entre 60 y 900 segundos.' }
    & docker @($egressArgs + @('run', '--no-deps', '--rm', '-T', '--entrypoint', 'node', 'provision', '/workspace/commercial/provision.cjs', 'check-client'))
    if ($LASTEXITCODE -ne 0) { throw 'Client Secret ausente en /keys/api/client. Operacion bloqueada.' }
    & docker @($egressArgs + @('run', '--no-deps', '--rm', '-T', '--entrypoint', 'node', 'provision', '/workspace/commercial/provision.cjs', 'check-egress'))
    if ($LASTEXITCODE -ne 0) { throw 'Egress no aprovisionado. Ejecuta AddEgress antes de abrir AUTORIZACION_PUNTUAL.' }
    $openJson = (@{ ttlSec = $WindowTtlSec } | ConvertTo-Json -Compress)
    $openJson | & docker @($egressArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'open-auth'))
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo abrir ventana AUTORIZACION_PUNTUAL en PostgreSQL.' }
    $env:ML_MODE = 'AUTORIZACION_PUNTUAL'
    try {
      & docker @($egressArgs + @('--profile', 'prepare', '--profile', 'egress', 'up', '-d', '--no-deps', '--force-recreate', '--wait', 'egress', 'api', 'web'))
      if ($LASTEXITCODE -ne 0) { throw 'Fallo al aplicar ML_MODE=AUTORIZACION_PUNTUAL en egress/api/web.' }
    } finally {
      Remove-Item env:ML_MODE -ErrorAction SilentlyContinue
    }
    Write-Host "Ventana AUTORIZACION_PUNTUAL abierta (${WindowTtlSec}s) sin reiniciar receiver ni postgres." -ForegroundColor Yellow
  }
  'CloseAuthWindow' {
    '{}' | & docker @($egressArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'close-auth'))
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo cerrar normalmente la ventana puntual en PostgreSQL.' }
    $env:ML_MODE = 'PREPARACION'
    try {
      & docker @($egressArgs + @('--profile', 'prepare', '--profile', 'egress', 'up', '-d', '--no-deps', '--force-recreate', '--wait', 'egress', 'api', 'web'))
      if ($LASTEXITCODE -ne 0) { throw 'Fallo al regresar egress/api/web a PREPARACION.' }
    } finally {
      Remove-Item env:ML_MODE -ErrorAction SilentlyContinue
    }
    Write-Host 'Ventana puntual cerrada normalmente (PREPARACION restaurada conservando tokens en cuarentena y sin incrementar generation).' -ForegroundColor Green
  }
}
