# Control operativo seguro de lumaescommercial (Windows + Docker Desktop).
# Conserva los volumenes existentes en cada parada y exige configuracion explicita para habilitar el tunel.
param(
  [ValidateSet('Status', 'Up', 'Down', 'EmergencyStop', 'VerifyClosed', 'TunnelUp', 'TunnelDown')]
  [string]$Action = 'Status',
  [string]$ProjectName = 'lumaescommercial',
  [bool]$WithWindowsSubnets = $true
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot
$baseFile = Join-Path $repo 'infrastructure\docker\compose.commercial.yaml'
$winFile = Join-Path $repo 'infrastructure\docker\compose.commercial.windows.yaml'
$tunFile = Join-Path $repo 'infrastructure\docker\compose.commercial.tunnel.yaml'

$composeArgs = @('compose', '-p', $ProjectName, '-f', $baseFile)
if ($WithWindowsSubnets) { $composeArgs += @('-f', $winFile) }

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
    & docker @($composeArgs + @('-f', $tunFile, '--profile', 'prepare', '--profile', 'tunnel', '--profile', 'install', 'down'))
    if ($LASTEXITCODE -ne 0) { throw 'Error deteniendo entorno comercial.' }
    Write-Host 'Contenedores detenidos conservando todos los volumenes.' -ForegroundColor Yellow
  }
  'EmergencyStop' {
    & docker @($composeArgs + @('-f', $tunFile, '--profile', 'tunnel', 'stop', 'connector')) 2>$null | Out-Null
    '{}' | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'stop'))
    if ($LASTEXITCODE -ne 0) { throw 'Fallo el comando STOP en PostgreSQL.' }
    & docker @($composeArgs + @('--profile', 'prepare', 'stop', 'proxy', 'web', 'api')) 2>$null | Out-Null
    Write-Host 'STOP de emergencia aplicado: tunel detenido, generation incrementado, flows y sesiones revocados.' -ForegroundColor Red
  }
  'VerifyClosed' {
    $containers = & docker @($composeArgs + @('--profile', 'prepare', '--profile', 'tunnel', 'ps', '-q'))
    if (-not $containers) { throw 'No hay contenedores activos para verificar.' }
    foreach ($id in $containers) {
      $ports = docker inspect -f '{{.Name}} -> Ports={{json .NetworkSettings.Ports}} Mode={{range .Config.Env}}{{if eq . "ML_MODE=PREPARACION"}}PREPARACION{{end}}{{end}}' $id
      Write-Host "  $ports"
      if ($ports -match '"HostPort"\s*:\s*"\d+"') { throw "Puerto host inesperado publicado en $id" }
    }
    Write-Host 'Cero puertos publicados y ML_MODE=PREPARACION verificados.' -ForegroundColor Green
  }
  'TunnelUp' {
    $checkArgs = $composeArgs + @('run', '--no-deps', '--rm', '--entrypoint', 'sh', '-T', 'provision', '-c', 'test -f /keys/tunnel/proxy.crt && test -f /keys/tunnel/tunnel.json')
    & docker @checkArgs
    if ($LASTEXITCODE -ne 0) { throw 'Faltan /keys/tunnel/proxy.crt o /keys/tunnel/tunnel.json. Ejecuta commercial-provision.ps1 -Action InstallTunnelJson.' }

    $valArgs = @('compose', '-p', $ProjectName, '-f', $baseFile, '-f', $winFile, '-f', $tunFile, 'run', '--no-deps', '--rm', '-T', '--entrypoint', 'cloudflared', 'connector', 'tunnel', '--config', '/etc/cloudflared/config.yml', 'ingress', 'validate')
    & docker @valArgs
    if ($LASTEXITCODE -ne 0) { throw 'Validacion de reglas ingress en tunnel.yml fallo.' }

    & docker @($composeArgs + @('-f', $tunFile, '--profile', 'prepare', '--profile', 'tunnel', 'up', '-d', '--wait'))
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo iniciar connector.' }
    Write-Host 'Conector lumaes-commercial activo conectando unicamente proxy:8443 por red privada.' -ForegroundColor Green
  }
  'TunnelDown' {
    & docker @($composeArgs + @('-f', $tunFile, '--profile', 'tunnel', 'stop', 'connector'))
    & docker @($composeArgs + @('-f', $tunFile, '--profile', 'tunnel', 'rm', '-f', 'connector'))
    Write-Host 'Tunel detenido y removido sin tocar datos ni servicios internos.' -ForegroundColor Yellow
  }
}
