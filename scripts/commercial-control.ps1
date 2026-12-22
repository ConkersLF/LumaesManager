# Control operativo seguro de lumaescommercial (Windows + Docker Desktop).
# Conserva los volumenes existentes en cada parada y exige configuracion explicita para habilitar el tunel.
param(
  [ValidateSet('Status', 'Up', 'Down', 'EmergencyStop', 'VerifyClosed', 'TunnelUp', 'TunnelDown', 'EgressUp', 'EgressDown', 'OpenAuthWindow', 'CloseAuthWindow')]
  [string]$Action = 'Status',
  [string]$ProjectName = 'lumaescommercial',
  [int]$WindowTtlSec = 600,
  [bool]$WithWindowsSubnets = $true,
  [string[]]$ExtraComposeFiles = @(),
  [switch]$AllowLegacy2A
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
    $fullExtra = if ([System.IO.Path]::IsPathRooted($extraFile)) { [System.IO.Path]::GetFullPath($extraFile) } else { [System.IO.Path]::GetFullPath((Join-Path $repo $extraFile)) }
    if (-not (Test-Path -LiteralPath $fullExtra -PathType Leaf)) { throw "No existe el overlay compose adicional: $extraFile" }
    $composeArgs += @('-f', $fullExtra)
    $egressArgs += @('-f', $fullExtra)
  }
}

function Get-ComposeServiceEnvValue($SvcObj, [string]$Key) {
  if ($null -eq $SvcObj -or $null -eq $SvcObj.environment) { return '' }
  $envObj = $SvcObj.environment
  if ($envObj.PSObject.Properties.Name -contains $Key) {
    $val = $envObj.$Key
    if ($null -eq $val) { return '' }
    return [string]$val
  }
  return ''
}

function Assert-ControlCompositionParity {
  $rawCfg = & docker @($egressArgs + @('--profile', 'prepare', '--profile', 'egress', '--profile', 'install', 'config', '--format', 'json'))
  if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace(($rawCfg -join ''))) {
    throw 'No se pudo resolver la configuracion Compose comercial.'
  }
  $cfg = ($rawCfg -join "`n") | ConvertFrom-Json
  $servicesToCheck = @('provision', 'migrate', 'web', 'proxy', 'receiver', 'api', 'egress')
  $images = @()
  foreach ($svcName in $servicesToCheck) {
    $img = [string]$cfg.services.$svcName.image
    if ([string]::IsNullOrWhiteSpace($img)) { throw "Imagen faltante en servicio $svcName." }
    $images += $img
  }
  $distinct = @($images | Select-Object -Unique)
  if ($distinct.Count -ne 1) {
    throw ("Incompatibilidad de imagenes Compose entre servicios ($($distinct -join ', ')). Todos los servicios comerciales deben usar la misma imagen coherente.")
  }
  $resolvedImg = $distinct[0]

  $prevEap = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    $existingImgs = @(& docker ps -a --filter "label=com.docker.compose.project=$ProjectName" --format '{{.Image}}' 2>$null)
  } finally {
    $ErrorActionPreference = $prevEap
  }
  $hasCandidateContainer = $false
  foreach ($eImg in $existingImgs) {
    if (-not [string]::IsNullOrWhiteSpace($eImg) -and $eImg -cmatch '^lumaescommercial:(?!2a$).+') {
      $hasCandidateContainer = $true
    }
  }
  if ($resolvedImg -ceq 'lumaescommercial:2a') {
    if ($hasCandidateContainer) {
      throw 'Degradacion prohibida: existen contenedores candidatos 3c activos o previos y falta -ExtraComposeFiles con compose.commercial.close-3c.yaml.'
    }
    if (-not $AllowLegacy2A) {
      throw 'Overlay candidato requerido: falta -ExtraComposeFiles con compose.commercial.close-3c.yaml (usa -AllowLegacy2A unicamente sobre instalaciones heredadas 2A).'
    }
  }

  $apiReview = Get-ComposeServiceEnvValue $cfg.services.api 'LUMAES_IDENTITY_REVIEW'
  $egressReview = Get-ComposeServiceEnvValue $cfg.services.egress 'LUMAES_IDENTITY_REVIEW'
  if (-not [string]::IsNullOrEmpty($apiReview) -and ($apiReview -cnotin @('candidate-3c', 'attested-3b4'))) {
    throw "Valor invalido en LUMAES_IDENTITY_REVIEW para api: $apiReview"
  }
  if (-not [string]::IsNullOrEmpty($egressReview) -and ($egressReview -cnotin @('candidate-3c', 'attested-3b4'))) {
    throw "Valor invalido en LUMAES_IDENTITY_REVIEW para egress: $egressReview"
  }
  if ($apiReview -cne $egressReview) {
    throw "Asimetria prohibida en LUMAES_IDENTITY_REVIEW (api='$apiReview', egress='$egressReview'). Debe coincidir en ambos servicios."
  }
  return [PSCustomObject]@{ Image = $resolvedImg; ReviewMode = $apiReview }
}

function Read-DrainReport([string]$Command) {
  $raw = '{}' | & docker @($egressArgs + @('run','--no-deps','--rm','-T','migrate',$Command))
  if ($LASTEXITCODE -ne 0) { throw 'EGRESS_STOP_BLOCKED: SQL unavailable or admission not closed' }
  $r = ($raw | Select-Object -Last 1) | ConvertFrom-Json
  if ($r.mode -cne 'PREPARACION' -or $r.state -notin @('CLOSED_AND_RECONCILED','CLOSED_PENDING_RECONCILIATION','UNCERTAIN_REQUIRES_REVIEW')) { throw 'Invalid drain report' }
  return $r
}
function Assert-Drained($Report) {
  if ($Report.state -cne 'CLOSED_AND_RECONCILED' -or $Report.pendingReconciliation -ne $false -or
      $Report.inFlightExchanging -ne 0 -or $Report.uncertainFlows -ne 0 -or $Report.unreconciledTokenWindows -ne 0) {
    Write-Host ($Report | ConvertTo-Json -Depth 5 -Compress)
    throw "EGRESS_STOP_BLOCKED: $($Report.state)"
  }
}

# One operator per project on this host. STOP never queues behind a drain.
$lock = $null
$owned = $false
try {
  if ($Action -in @('Up','Down','EgressUp','EgressDown','OpenAuthWindow','CloseAuthWindow')) {
    $lock = New-Object System.Threading.Mutex($false, "Global\LumaesControl_$ProjectName")
    try { $owned = $lock.WaitOne(0) } catch [System.Threading.AbandonedMutexException] { $owned = $true }
    if (!$owned) { throw 'ADMIN_TRANSITION_BUSY' }
    $parity = Assert-ControlCompositionParity
    if ($parity.Image -cne 'lumaescommercial:3c-close-03') { throw 'Transactional close candidate required' }
    if ($Action -eq 'Up') {
      & docker @($composeArgs + @('--profile','prepare','up','-d','--no-deps','--no-recreate','--wait','postgres'))
      if ($LASTEXITCODE) { throw 'PostgreSQL unavailable' }
    }
    if ($Action -ne 'CloseAuthWindow') { Assert-Drained (Read-DrainReport 'drain-status') }
  }
switch ($Action) {
  'Status' {
    & docker @($composeArgs + @('--profile', 'prepare', '--profile', 'tunnel', 'ps', '-a'))
    exit $LASTEXITCODE
  }
  'Up' {
    $null = Assert-ControlCompositionParity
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
    $serviceReviewByRole = @{}
    $serviceImageByRole = @{}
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
        $reviewEntry = @($info.Config.Env | Where-Object { $_ -like 'LUMAES_IDENTITY_REVIEW=*' })
        $serviceReviewByRole[$svc] = if ($reviewEntry.Count -gt 0) { ($reviewEntry[0] -replace '^LUMAES_IDENTITY_REVIEW=', '') } else { '' }
        $serviceImageByRole[$svc] = [string]$info.Image
        $modeLabel = 'PREPARACION'
      } else {
        $modeLabel = 'INFRA_INTERNA'
      }
      Write-Host "  $($info.Name) ($svc) -> Ports=$portsJson Mode=$modeLabel"
    }
    if ($serviceReviewByRole.ContainsKey('api') -and $serviceReviewByRole.ContainsKey('egress') -and ($serviceReviewByRole['api'] -cne $serviceReviewByRole['egress'])) {
      throw "Deriva detectada en VerifyClosed: LUMAES_IDENTITY_REVIEW diverge entre api y egress."
    }
    if ($serviceImageByRole.ContainsKey('api') -and $serviceImageByRole.ContainsKey('egress') -and ($serviceImageByRole['api'] -cne $serviceImageByRole['egress'])) {
      throw "Deriva de imagen detectada en VerifyClosed entre api y egress."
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
    $null = Assert-ControlCompositionParity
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
    $parity = Assert-ControlCompositionParity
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
    $apiId = (& docker @($egressArgs + @('--profile', 'prepare', '--profile', 'egress', 'ps', '-q', 'api')) | Select-Object -First 1)
    $egressId = (& docker @($egressArgs + @('--profile', 'prepare', '--profile', 'egress', 'ps', '-q', 'egress')) | Select-Object -First 1)
    if ([string]::IsNullOrWhiteSpace($apiId) -or [string]::IsNullOrWhiteSpace($egressId)) {
      throw 'Falta contenedor api o egress despues de OpenAuthWindow.'
    }
    $apiInfo = (& docker inspect --format '{{json .}}' $apiId) | ConvertFrom-Json
    $egressInfo = (& docker inspect --format '{{json .}}' $egressId) | ConvertFrom-Json
    if ($apiInfo.Image -cne $egressInfo.Image) {
      throw 'Deriva de imagen tras recrear api y egress en OpenAuthWindow.'
    }
    $apiEnvRev = (@($apiInfo.Config.Env | Where-Object { $_ -like 'LUMAES_IDENTITY_REVIEW=*' }) -replace '^LUMAES_IDENTITY_REVIEW=', '') -join ''
    $egrEnvRev = (@($egressInfo.Config.Env | Where-Object { $_ -like 'LUMAES_IDENTITY_REVIEW=*' }) -replace '^LUMAES_IDENTITY_REVIEW=', '') -join ''
    if ($apiEnvRev -cne $egrEnvRev -or $apiEnvRev -cne $parity.ReviewMode) {
      throw "Deriva de LUMAES_IDENTITY_REVIEW post-recreacion (esperado='$($parity.ReviewMode)', api='$apiEnvRev', egress='$egrEnvRev')."
    }
    & docker @($egressArgs + @('exec', '-T', 'api', 'node', '-e', "const s=require('/workspace/commercial/server.cjs'),c=require('/workspace/commercial/common.cjs');s.probeEgressPolicy(process.env.EGRESS_URL,c.optionalFile('egress'),c.file('cert'),c.file('key')).then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.blockReason||e.message);process.exit(1)})"))
    if ($LASTEXITCODE -ne 0) { throw 'Fallo la verificacion mTLS de simetria entre api y egress.' }
    Write-Host "Ventana AUTORIZACION_PUNTUAL abierta (${WindowTtlSec}s) con paridad mTLS verificada ($($parity.Image))." -ForegroundColor Yellow
  }
  'CloseAuthWindow' {
    $null = Assert-ControlCompositionParity
    $closeStatus = Read-DrainReport 'close-auth'
    $deadline = [Diagnostics.Stopwatch]::StartNew()
    while ($closeStatus.state -eq 'CLOSED_PENDING_RECONCILIATION' -and $deadline.Elapsed.TotalSeconds -lt 10) {
      Start-Sleep -Milliseconds 500
      $closeStatus = Read-DrainReport 'drain-status'
    }
    Assert-Drained $closeStatus
    Write-Host ($closeStatus | ConvertTo-Json -Depth 5 -Compress)
    $running = @(& docker @($egressArgs + @('--profile','prepare','--profile','egress','ps','-q','api','web','egress')))
    if ($LASTEXITCODE) { throw 'Container inventory unavailable' }
    $transition = $false
    foreach ($id in $running) {
      $mode = & docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' $id | Where-Object { $_ -match '^ML_MODE=' }
      if ($LASTEXITCODE -or !$mode) { throw 'Unknown runtime mode' }
      if ($mode -ne 'ML_MODE=PREPARACION') { $transition = $true }
    }
    if (!$transition) { return }
    if ($running.Count -ne 3) { throw 'Incomplete transition: review services' }
    $env:ML_MODE = 'PREPARACION'
    try {
      & docker @($egressArgs + @('--profile', 'prepare', '--profile', 'egress', 'up', '-d', '--no-deps', '--force-recreate', '--wait', 'egress', 'api', 'web'))
      if ($LASTEXITCODE -ne 0) { throw 'Fallo al regresar egress/api/web a PREPARACION.' }
    } finally {
      Remove-Item env:ML_MODE -ErrorAction SilentlyContinue
    }

    Write-Host "Ventana puntual cerrada normalmente (PREPARACION restaurada; held=$($closeStatus.heldFlows), inFlight=$($closeStatus.inFlightExchanging), uncertain=$($closeStatus.uncertainFlows))." -ForegroundColor Green
  }
}

} finally {
  if ($lock) {
    if ($owned) { $lock.ReleaseMutex() }
    $lock.Dispose()
  }
}
