# Aprovisionamiento privado e interactivo del entorno comercial Lumaes Manager (Windows + Docker Desktop).
# Nunca pasa secretos por argumentos CLI, variables de entorno ni archivos versionados: usa unicamente stdin en memoria.
param(
  [ValidateSet('Provision', 'VerifyProvision', 'UpdateSeller', 'SetOwnerPassword', 'InstallTunnelJson', 'InstallClientSecret', 'VerifyClientSecret', 'AddEgress', 'VerifyEgress', 'Status')]
  [string]$Action = 'Provision',
  [string]$ProjectName = 'lumaescommercial',
  [string]$SellerId = '',
  [string]$TunnelJsonPath = '',
  [switch]$ReplaceTunnelJson,
  [bool]$WithWindowsSubnets = $true,
  [string[]]$ExtraComposeFiles = @(),
  [switch]$AllowLegacy2A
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
    $fullExtra = if ([System.IO.Path]::IsPathRooted($extraFile)) { [System.IO.Path]::GetFullPath($extraFile) } else { [System.IO.Path]::GetFullPath((Join-Path $repo $extraFile)) }
    if (-not (Test-Path -LiteralPath $fullExtra -PathType Leaf)) { throw "No existe el overlay compose adicional: $extraFile" }
    $composeArgs += @('-f', $fullExtra)
    $egressArgs += @('-f', $fullExtra)
  }
}

function Resolve-ProvisionCompositionParity {
  $rawCfg = & docker @($egressArgs + @('--profile', 'prepare', '--profile', 'egress', '--profile', 'install', 'config', '--format', 'json'))
  if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace(($rawCfg -join ''))) {
    throw 'No se pudo resolver la configuracion Compose para aprovisionamiento.'
  }
  $cfg = ($rawCfg -join "`n") | ConvertFrom-Json
  $servicesToCheck = @('provision', 'migrate', 'web', 'proxy', 'receiver', 'api', 'egress')
  $images = @()
  foreach ($svcName in $servicesToCheck) {
    $img = [string]$cfg.services.$svcName.image
    if ([string]::IsNullOrWhiteSpace($img)) { throw "Imagen vacia en servicio $svcName." }
    $images += $img
  }
  $distinct = @($images | Select-Object -Unique)
  if ($distinct.Count -ne 1) {
    throw ("Incompatibilidad de imagenes Compose entre servicios ($($distinct -join ', ')).")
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
      throw 'Degradacion prohibida: existen contenedores candidatos 3c y no puedes ejecutar herramientas 2A sobre este proyecto.'
    }
    if (-not $AllowLegacy2A) {
      throw 'Overlay candidato requerido: falta -ExtraComposeFiles con compose.commercial.close-3c.yaml (usa -AllowLegacy2A unicamente sobre instalaciones heredadas 2A).'
    }
  }
  return $resolvedImg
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
  $resolvedImg = Resolve-ProvisionCompositionParity
  $run += @($resolvedImg,'/verify/verify-provision.cjs',$Mode)
  & docker @run
  if ($LASTEXITCODE -ne 0) { throw 'Verification blocked. Do not repeat Provision.' }
}

if ($Action -eq 'VerifyProvision') {
  Test-SecretVolumePermissions -Mode closed
  exit 0
}

if ($Action -eq 'UpdateSeller') {
  $resolvedImg = Resolve-ProvisionCompositionParity
  if ($resolvedImg -cne 'lumaescommercial:3c-close-03') {
    throw 'Se requiere la imagen candidata lumaescommercial:3c-close-03 para UpdateSeller.'
  }

  $targetSeller = if ([string]::IsNullOrWhiteSpace($SellerId)) {
    Read-Host 'Nuevo Expected Seller ID de Mercado Libre (solo digitos)'
  } else {
    $SellerId.Trim()
  }
  if ($targetSeller -notmatch '^[1-9]\d{0,19}$' -or $targetSeller -ceq '1932960715884204') {
    throw 'Seller ID invalido o coincide con APP ID (1932960715884204).'
  }

  $prevEap = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    $null = & docker volume inspect ($ProjectName + '_egresskey') 2>$null
    $hasEgressVol = ($LASTEXITCODE -eq 0)
    $egressIds = @(& docker ps -a --filter "label=com.docker.compose.project=$ProjectName" --filter 'label=com.docker.compose.service=egress' --format '{{.ID}}' 2>$null)
  } finally {
    $ErrorActionPreference = $prevEap
  }
  if ($hasEgressVol) {
    throw 'Egress ya aprovisionado: UpdateSeller solo esta soportado antes de AddEgress.'
  }
  if ($egressIds.Count -gt 0 -and -not [string]::IsNullOrWhiteSpace(($egressIds -join ''))) {
    throw 'Contenedor egress residual detectado: retira el contenedor huerfano antes de UpdateSeller.'
  }

  foreach ($volKey in @('pgdata', 'pgkey', 'rediskey', 'admin', 'webkey', 'proxykey', 'apikey', 'receiverkey', 'tunnelkey')) {
    $volName = $ProjectName + '_' + $volKey
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try { $volJson = & docker volume inspect --format '{{json .Labels}}' $volName 2>$null } finally { $ErrorActionPreference = $prevEap }
    if ($LASTEXITCODE -ne 0 -or -not $volJson) { throw "Missing volume $volKey. No changes made." }
    $volLabels = $volJson | ConvertFrom-Json
    if ($volLabels.'com.docker.compose.project' -cne $ProjectName -or $volLabels.'com.docker.compose.volume' -cne $volKey) {
      throw "Volume binding mismatch: $volKey"
    }
  }

  $active = @(& docker ps --filter "label=com.docker.compose.project=$ProjectName" --format '{{.ID}}')
  if ($LASTEXITCODE -ne 0 -or $active.Count -ne 1) {
    throw 'UpdateSeller requiere unicamente PostgreSQL comercial activo (deten redis/api/web/proxy/receiver/connector antes de actualizar config).'
  }
  $pg = $active[0]
  $pgLabels = & docker inspect --format '{{json .Config.Labels}}' $pg | ConvertFrom-Json
  if ($LASTEXITCODE -ne 0 -or $pgLabels.'com.docker.compose.service' -cne 'postgres') {
    throw 'PostgreSQL comercial no identificado.'
  }
  $pgHealth = & docker inspect --format '{{.State.Health.Status}}' $pg
  if ($LASTEXITCODE -ne 0 -or $pgHealth -ne 'healthy') {
    throw 'PostgreSQL comercial no saludable.'
  }
  $pgPorts = & docker port $pg
  if ($LASTEXITCODE -ne 0 -or $pgPorts) {
    throw 'Puertos host inesperados o fallo de inspeccion en PostgreSQL.'
  }

  $drainRaw = '{}' | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'drain-status'))
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo verificar estado cerrado de PostgreSQL antes de UpdateSeller.' }
  $drain = ($drainRaw | Select-Object -Last 1) | ConvertFrom-Json
  if ($drain.mode -cne 'PREPARACION' -or $drain.state -cne 'CLOSED_AND_RECONCILED' -or $drain.pendingReconciliation -ne $false) {
    throw "UpdateSeller bloqueado por conciliacion pendiente o modo inesperado ($($drain.mode)/$($drain.state))."
  }

  $payload = (@{ seller = $targetSeller } | ConvertTo-Json -Compress)
  $volOut = $payload | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', '--entrypoint', 'node', 'provision', '/workspace/commercial/provision.cjs', 'set-seller'))
  if ($LASTEXITCODE -ne 0) { throw 'Actualizacion de Seller ID en volumenes de configuracion rechazada.' }

  $dbOut = $payload | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'update-seller'))
  if ($LASTEXITCODE -ne 0) { throw 'Actualizacion de Seller ID en PostgreSQL rechazada.' }
  $dbObj = ($dbOut | Select-Object -Last 1) | ConvertFrom-Json
  if (-not $dbObj.ok -or $dbObj.seller -cne $targetSeller) { throw 'Verificacion de update-seller en PostgreSQL no coincide.' }

  $chkOut = & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', '--entrypoint', 'node', 'provision', '/workspace/commercial/provision.cjs', 'check-seller'))
  if ($LASTEXITCODE -ne 0) { throw 'Verificacion check-seller de volumenes fallo.' }
  $chkObj = ($chkOut | Select-Object -Last 1) | ConvertFrom-Json
  if (-not $chkObj.ok -or $chkObj.seller -cne $targetSeller) { throw 'Verificacion check-seller no coincide con el Seller ID objetivo.' }

  $drainAfterRaw = '{}' | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'drain-status'))
  if ($LASTEXITCODE -ne 0) { throw 'Verificacion drain-status posterior a UpdateSeller fallo.' }

  Write-Host ("Seller ID actualizado y verificado en 5 config y PostgreSQL: seller=$($dbObj.seller) mode=$($dbObj.mode) gen=$($dbObj.generation)") -ForegroundColor Green
  exit 0
}

if ($Action -eq 'Status') {
  & docker @($composeArgs + @('--profile', 'prepare', '--profile', 'install', 'ps', '-a'))
  exit $LASTEXITCODE
}

if ($Action -eq 'InstallClientSecret') {
  $null = Resolve-ProvisionCompositionParity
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
  $null = Resolve-ProvisionCompositionParity
  & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', '--entrypoint', 'node', 'provision', '/workspace/commercial/provision.cjs', 'check-client'))
  if ($LASTEXITCODE -ne 0) { throw 'Client Secret no instalado o invalido en /keys/api/client.' }
  exit 0
}

if ($Action -eq 'SetOwnerPassword') {
  $null = Resolve-ProvisionCompositionParity
  $drainRaw = '{}' | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'drain-status'))
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo verificar estado cerrado de PostgreSQL antes de SetOwnerPassword.' }
  $drain = ($drainRaw | Select-Object -Last 1) | ConvertFrom-Json
  if ($drain.mode -cne 'PREPARACION' -or $drain.state -cne 'CLOSED_AND_RECONCILED' -or $drain.pendingReconciliation -ne $false) {
    throw "SetOwnerPassword requiere PREPARACION y CLOSED_AND_RECONCILED (actual: $($drain.mode)/$($drain.state))."
  }

  $s1 = Read-Host 'Nueva contrasena OWNER (minimo 20 caracteres, sin eco)' -AsSecureString
  $s2 = Read-Host 'Confirma contrasena OWNER' -AsSecureString
  $p1 = ConvertFrom-SecurePlain $s1
  $p2 = ConvertFrom-SecurePlain $s2
  if ($p1.Length -lt 20 -or -not ($p1 -ceq $p2)) {
    $p1 = $null; $p2 = $null
    throw 'La contrasena OWNER no coincide o tiene menos de 20 caracteres.'
  }
  $payload = (@{ owner = $p1 } | ConvertTo-Json -Compress)
  $p1 = $null; $p2 = $null
  $setOwnerJs = "const fs=require('node:fs'),c=require('node:crypto');const i=JSON.parse(fs.readFileSync(0,'utf8').replace(/^\uFEFF/,''));if(!i||typeof i.owner!=='string'||i.owner.length<20)process.exit(2);const sp='/keys/web/owner_salt',dp='/keys/web/owner_digest',tp=dp+'.tmp.'+process.pid;try{const ss=fs.lstatSync(sp);if(!ss.isFile()||ss.uid!==1000||ss.gid!==1000||ss.nlink!==1||(ss.mode&0o7777)!==0o400)process.exit(3);const salt=fs.readFileSync(sp,'utf8');if(!/^[\w-]{43}$/.test(salt))process.exit(4);const dig=c.scryptSync(i.owner,salt,32).toString('hex');fs.writeFileSync(tp,dig,{flag:'wx',mode:0o400});fs.chownSync(tp,1000,1000);const chk=c.scryptSync(i.owner,salt,32);if(!c.timingSafeEqual(chk,Buffer.from(fs.readFileSync(tp,'utf8'),'hex')))process.exit(5);fs.renameSync(tp,dp);fs.chmodSync(dp,0o400);const d2=fs.lstatSync(dp);if(!d2.isFile()||d2.uid!==1000||d2.gid!==1000||d2.nlink!==1||(d2.mode&0o7777)!==0o400||!/^[0-9a-f]{64}$/.test(fs.readFileSync(dp,'utf8')))process.exit(6);console.log('OWNER_DIGEST_UPDATED_OK');}finally{try{if(fs.existsSync(tp))fs.unlinkSync(tp)}catch{}}"
  try {
    $payload | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', '--entrypoint', 'node', 'provision', '-e', $setOwnerJs))
    if ($LASTEXITCODE -ne 0) { throw 'Actualizacion de contrasena OWNER rechazada.' }
  } finally {
    $payload = $null
    [GC]::Collect()
  }

  $webRunning = @(& docker @($composeArgs + @('--profile', 'prepare', 'ps', '-q', 'web')))
  if ($LASTEXITCODE -eq 0 -and -not [string]::IsNullOrWhiteSpace(($webRunning -join ''))) {
    & docker @($composeArgs + @('--profile', 'prepare', 'up', '-d', '--no-deps', '--force-recreate', '--wait', 'web'))
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo recargar el servicio web con la nueva contrasena OWNER.' }
  }
  Write-Host 'Contrasena OWNER actualizada de forma segura y servicio web sincronizado (PREPARACION).' -ForegroundColor Green
  exit 0
}

if ($Action -eq 'AddEgress') {
  $null = Resolve-ProvisionCompositionParity
  & docker @($egressArgs + @('run', '--no-deps', '--rm', '-T', 'provision', 'add-egress'))
  if ($LASTEXITCODE -ne 0) { throw 'Aprovisionamiento aditivo de egress rechazado.' }
  & docker @($egressArgs + @('--profile', 'install', 'up', '-d', '--no-recreate', '--wait', 'postgres'))
  if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL comercial no disponible para upgrade_v3.' }
  '{}' | & docker @($egressArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'upgrade_v3'))
  if ($LASTEXITCODE -ne 0) { throw 'Actualizacion SQL aditiva guard_v3 fallida.' }
  & docker @($egressArgs + @('run', '--no-deps', '--rm', '-T', '--entrypoint', 'node', 'provision', '/workspace/commercial/provision.cjs', 'check-egress'))
  if ($LASTEXITCODE -ne 0) { throw 'Verificacion de secretos egress fallida.' }
  exit 0
}

if ($Action -eq 'VerifyEgress') {
  $null = Resolve-ProvisionCompositionParity
  & docker @($egressArgs + @('run', '--no-deps', '--rm', '-T', '--entrypoint', 'node', 'provision', '/workspace/commercial/provision.cjs', 'check-egress'))
  if ($LASTEXITCODE -ne 0) { throw 'Verificacion de egress fallida.' }
  exit 0
}

if ($Action -eq 'InstallTunnelJson') {
  $null = Resolve-ProvisionCompositionParity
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
$null = Resolve-ProvisionCompositionParity
$seller = Read-Host 'Expected Seller ID de Mercado Libre (solo digitos)'
if ($seller -notmatch '^[1-9]\d{0,19}$' -or $seller -ceq '1932960715884204') { throw 'Seller ID invalido o coincide con APP ID.' }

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

& docker @($composeArgs + @('--profile', 'install', 'up', '-d', '--no-recreate', '--wait', 'postgres'))
if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL comercial no arranco.' }

'{}' | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'migrate'))
if ($LASTEXITCODE -ne 0) { throw 'Migracion SQL comercial fallida.' }

'{}' | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'guard'))
if ($LASTEXITCODE -ne 0) { throw 'Instalacion de roles y funciones guard fallida.' }

Test-SecretVolumePermissions
Write-Host 'Aprovisionamiento inicial completado en estado cerrado (PREPARACION).' -ForegroundColor Green
