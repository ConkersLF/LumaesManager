# Aprovisionamiento privado e interactivo del entorno comercial Lumaes Manager (Windows + Docker Desktop).
# Nunca pasa secretos por argumentos CLI, variables de entorno ni archivos versionados: usa unicamente stdin en memoria.
param(
  [ValidateSet('Provision', 'VerifyProvision', 'InstallTunnelJson', 'InstallClientSecret', 'VerifyClientSecret', 'AddEgress', 'VerifyEgress', 'Status')]
  [string]$Action = 'Provision',
  [string]$ProjectName = 'lumaescommercial',
  [string]$TunnelJsonPath = '',
  [switch]$ReplaceTunnelJson,
  [bool]$WithWindowsSubnets = $true,
  [string[]]$ExtraComposeFiles = @()
)

$ErrorActionPreference = 'Stop'
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
[Console]::InputEncoding = $OutputEncoding
[Console]::OutputEncoding = $OutputEncoding
$repo = Split-Path $PSScriptRoot
$composeArgs = @('compose', '-p', $ProjectName, '-f', (Join-Path $repo 'infrastructure\docker\compose.commercial.yaml'))
if ($WithWindowsSubnets) {
  $composeArgs += @('-f', (Join-Path $repo 'infrastructure\docker\compose.commercial.windows.yaml'))
}
$egressArgs = $composeArgs + @('-f', (Join-Path $repo 'infrastructure\docker\compose.commercial.egress.yaml'))
if ($WithWindowsSubnets) {
  $egressArgs += @('-f', (Join-Path $repo 'infrastructure\docker\compose.commercial.egress.windows.yaml'))
}
foreach ($extraFile in $ExtraComposeFiles) {
  if (-not [string]::IsNullOrWhiteSpace($extraFile)) {
    $composeArgs += @('-f', $extraFile)
    $egressArgs += @('-f', $extraFile)
  }
}

function ConvertFrom-SecurePlain([Security.SecureString]$Sec) {
  if ($null -eq $Sec) { return '' }
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Sec)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
  finally {
    if ($bstr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
  }
}

function Assert-ExternalFile([string]$PathValue) {
  if ([string]::IsNullOrWhiteSpace($PathValue)) { throw 'Ruta requerida.' }
  $full = [System.IO.Path]::GetFullPath($PathValue)
  if ($full.StartsWith($repo, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw 'Prohibido ubicar secretos o respaldos dentro del repositorio.'
  }
  if (-not (Test-Path -LiteralPath $full -PathType Leaf)) {
    throw "No existe el archivo: $full"
  }
  return $full
}

function Test-SecretVolumePermissions {
  param([ValidateSet('closed','client','tunnel')][string]$Mode = 'closed')
  if ($ProjectName -cnotmatch '^[a-z0-9][a-z0-9_-]*$') { throw 'Invalid Compose project.' }
  $source = Join-Path $repo 'infrastructure\commercial'
  if (-not (Test-Path -LiteralPath (Join-Path $source 'verify-provision.cjs') -PathType Leaf)) { throw 'Missing verifier.' }

  # Inspect first. Never invoke compose run/up on an unverified installation.
  $map = [ordered]@{pgkey='pg';rediskey='redis';admin='admin';webkey='web';proxykey='proxy';apikey='api';receiverkey='receiver';tunnelkey='tunnel'}
  $run = @('run','--rm','--pull=never','--read-only','--user','0:0','--cap-drop=ALL','--cap-add=DAC_OVERRIDE','--cap-add=SETGID','--cap-add=SETUID',
    '--security-opt=no-new-privileges','--log-driver=none','-e','ML_MODE=PREPARACION','--entrypoint','node','--mount',"type=bind,src=$source,dst=/verify,readonly")
  foreach ($key in (@($map.Keys) + @('pgdata'))) {
    $name = $ProjectName + '_' + $key
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try { $json = & docker volume inspect --format '{{json .Labels}}' $name 2>$null } finally { $ErrorActionPreference = $prevEap }
    if ($LASTEXITCODE -ne 0 -or -not $json) { throw "Missing volume $key. No changes made." }
    $labels = $json | ConvertFrom-Json
    if ($labels.'com.docker.compose.project' -cne $ProjectName -or $labels.'com.docker.compose.volume' -cne $key) { throw "Volume binding mismatch: $key" }
    if ($key -ne 'pgdata') { $run += @('--mount',"type=volume,src=$name,dst=/keys/$($map[$key]),readonly,volume-nocopy") }
  }
  if ($Mode -eq 'closed') {
    $active = @(& docker ps --filter "label=com.docker.compose.project=$ProjectName" --format '{{.ID}}')
    if ($LASTEXITCODE -ne 0 -or $active.Count -ne 1) { throw 'Expected only an active PostgreSQL service. Inspect without restarting.' }
    $pg = $active[0]
    $labels = & docker inspect --format '{{json .Config.Labels}}' $pg | ConvertFrom-Json
    if ($LASTEXITCODE -ne 0 -or $labels.'com.docker.compose.service' -cne 'postgres') { throw 'PostgreSQL not identified.' }
    $health = & docker inspect --format '{{.State.Health.Status}}' $pg
    if ($LASTEXITCODE -ne 0 -or $health -ne 'healthy') { throw 'PostgreSQL not healthy.' }
    $mounts = & docker inspect --format '{{json .Mounts}}' $pg | ConvertFrom-Json
    foreach ($key in 'pgdata','pgkey') {
      if (@($mounts | Where-Object { $_.Name -ceq ($ProjectName+'_'+$key) }).Count -ne 1) { throw 'Unexpected PostgreSQL volumes.' }
    }
    $ports = & docker port $pg
    if ($LASTEXITCODE -ne 0 -or $ports) { throw 'Published ports or inspection failure.' }
    $run += @('--network',"container:$pg")
  } else { $run += @('--network','none') }
  $run += @('lumaescommercial:2a','/verify/verify-provision.cjs',$Mode)
  & docker @run
  if ($LASTEXITCODE -ne 0) { throw 'Verification blocked. Do not repeat Provision.' }
}

if ($Action -eq 'VerifyProvision') {
  Test-SecretVolumePermissions -Mode closed
  exit 0
}

if ($Action -eq 'Status') {
  & docker @($composeArgs + @('--profile', 'prepare', '--profile', 'install', 'ps', '-a'))
  exit $LASTEXITCODE
}

if ($Action -eq 'InstallClientSecret') {
  Write-Host 'ATENCION: Solo ejecutar en ventana autorizada de F10.2B.3. El entorno permanece en ML_MODE=PREPARACION.' -ForegroundColor Yellow
  $sc = Read-Host 'Client Secret de Mercado Libre (sin eco)' -AsSecureString
  $clientPlain = ConvertFrom-SecurePlain $sc
  if ($clientPlain -notmatch '^[!-~]+$') {
    $clientPlain = $null
    throw 'Client Secret vacio o con caracteres no ASCII imprimibles.'
  }
  $payload = @{ client = $clientPlain } | ConvertTo-Json -Compress
  $clientPlain = $null
  try {
    $payload | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', '--entrypoint', 'node', 'provision', '/workspace/commercial/provision.cjs', 'set-client'))
    if ($LASTEXITCODE -ne 0) { throw 'Instalacion de Client Secret diferido rechazada.' }
  } finally {
    $payload = $null
    [GC]::Collect()
  }
  Test-SecretVolumePermissions -Mode client
  exit 0
}

if ($Action -eq 'VerifyClientSecret') {
  & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', '--entrypoint', 'node', 'provision', '/workspace/commercial/provision.cjs', 'check-client'))
  if ($LASTEXITCODE -ne 0) { throw 'Client Secret no instalado o invalido en /keys/api/client.' }
  exit 0
}

if ($Action -eq 'AddEgress') {
  & docker @($egressArgs + @('run', '--no-deps', '--rm', '-T', 'provision', 'add-egress'))
  if ($LASTEXITCODE -ne 0) { throw 'Aprovisionamiento aditivo de egress rechazado.' }
  & docker @($egressArgs + @('--profile', 'install', 'up', '-d', '--wait', 'postgres'))
  if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL comercial no disponible para upgrade_v3.' }
  '{}' | & docker @($egressArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'upgrade_v3'))
  if ($LASTEXITCODE -ne 0) { throw 'Actualizacion SQL aditiva guard_v3 fallida.' }
  & docker @($egressArgs + @('run', '--no-deps', '--rm', '-T', '--entrypoint', 'node', 'provision', '/workspace/commercial/provision.cjs', 'check-egress'))
  if ($LASTEXITCODE -ne 0) { throw 'Verificacion de secretos egress fallida.' }
  exit 0
}

if ($Action -eq 'VerifyEgress') {
  & docker @($egressArgs + @('run', '--no-deps', '--rm', '-T', '--entrypoint', 'node', 'provision', '/workspace/commercial/provision.cjs', 'check-egress'))
  if ($LASTEXITCODE -ne 0) { throw 'Verificacion de egress fallida.' }
  exit 0
}

if ($Action -eq 'InstallTunnelJson') {
  if ([string]::IsNullOrWhiteSpace($TunnelJsonPath)) {
    $TunnelJsonPath = Read-Host 'Ruta absoluta al archivo JSON del tunel (<UUID>.json generado por cloudflared fuera del repositorio)'
  }
  $full = Assert-ExternalFile $TunnelJsonPath
  $rawJson = [System.IO.File]::ReadAllText($full, [System.Text.Encoding]::UTF8)
  $payload = @{ tunnelJson = $rawJson; replace = [bool]$ReplaceTunnelJson } | ConvertTo-Json -Compress
  try {
    $payload | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', '--entrypoint', 'node', 'provision', '/workspace/commercial/provision.cjs', 'set-tunnel'))
    if ($LASTEXITCODE -ne 0) { throw 'Instalacion de tunnel.json rechazada.' }
  } finally {
    $rawJson = $null
    $payload = $null
    [GC]::Collect()
  }
  Test-SecretVolumePermissions -Mode tunnel
  exit 0
}

# Provision inicial interativo (por defecto difiere Client Secret real hasta F10.2B.3).
$seller = Read-Host 'Expected Seller ID de Mercado Libre (solo digitos)'
if ($seller -notmatch '^[1-9]\d{0,19}$') { throw 'Seller ID invalido.' }

$s1 = Read-Host 'Nueva contrasena OWNER (minimo 20 caracteres, sin eco)' -AsSecureString
$s2 = Read-Host 'Confirma contrasena OWNER' -AsSecureString
$p1 = ConvertFrom-SecurePlain $s1
$p2 = ConvertFrom-SecurePlain $s2
if ($p1.Length -lt 20 -or -not ($p1 -ceq $p2)) {
  $p1 = $null; $p2 = $null
  throw 'La contrasena OWNER no coincide o tiene menos de 20 caracteres.'
}

$deferChoice = Read-Host 'Diferir Client Secret de Mercado Libre hasta F10.2B.3? [S/n]'
$defer = [string]::IsNullOrWhiteSpace($deferChoice) -or $deferChoice.Trim() -match '^(s|si|y|yes)$'
$clientPlain = $null
if (-not $defer) {
  $sc = Read-Host 'Client Secret de Mercado Libre (sin eco)' -AsSecureString
  $clientPlain = ConvertFrom-SecurePlain $sc
  if ($clientPlain -notmatch '^[!-~]+$') {
    $p1 = $null; $p2 = $null; $clientPlain = $null
    throw 'Client Secret vacio o con caracteres no ASCII imprimibles.'
  }
}

$payloadObj = if ($defer) { @{ seller = $seller; owner = $p1; deferClient = $true } } else { @{ seller = $seller; owner = $p1; client = $clientPlain } }
$jsonPayload = $payloadObj | ConvertTo-Json -Compress
$p1 = $null; $p2 = $null; $clientPlain = $null; $payloadObj = $null

try {
  $jsonPayload | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', 'provision'))
  if ($LASTEXITCODE -ne 0) { throw 'Aprovisionamiento rechazado (verifique que los volumenes esten vacios).' }
} finally {
  $jsonPayload = $null
  [GC]::Collect()
}

& docker @($composeArgs + @('--profile', 'install', 'up', '-d', '--wait', 'postgres'))
if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL comercial no arranco.' }

'{}' | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'migrate'))
if ($LASTEXITCODE -ne 0) { throw 'Migracion SQL comercial fallida.' }

'{}' | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'guard'))
if ($LASTEXITCODE -ne 0) { throw 'Instalacion de roles y funciones guard fallida.' }

Test-SecretVolumePermissions
Write-Host 'Aprovisionamiento inicial completado en estado cerrado (PREPARACION).' -ForegroundColor Green
