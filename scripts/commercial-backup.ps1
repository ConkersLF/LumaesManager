# Respaldo cifrado externo y verificacion de recuperacion para la instancia comercial en Windows.
# La clave independiente (32 bytes base64url) nunca se guarda junto al respaldo ni se pasa en argumentos CLI.
param(
  [ValidateSet('GenerateKey', 'Backup', 'Verify', 'Rehydrate')]
  [string]$Action = 'Verify',
  [string]$DestinationPath = '',
  [string]$ProjectName = 'lumaescommercial',
  [switch]$DeferClient,
  [bool]$WithWindowsSubnets = $true,
  [string[]]$ExtraComposeFiles = @(),
  [switch]$AllowLegacy2A
)

$ErrorActionPreference = 'Stop'
if ($ProjectName -cnotmatch '^[a-z0-9][a-z0-9_-]*$') { throw 'Invalid Compose project.' }
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
[Console]::InputEncoding = $OutputEncoding
[Console]::OutputEncoding = $OutputEncoding
$repo = Split-Path $PSScriptRoot
$composeArgs = @('compose', '-p', $ProjectName, '-f', (Join-Path $repo 'infrastructure\docker\compose.commercial.yaml'))
if ($WithWindowsSubnets) {
  $composeArgs += @('-f', (Join-Path $repo 'infrastructure\docker\compose.commercial.windows.yaml'))
}
foreach ($extraFile in $ExtraComposeFiles) {
  if (-not [string]::IsNullOrWhiteSpace($extraFile)) {
    $fullExtra = if ([System.IO.Path]::IsPathRooted($extraFile)) { [System.IO.Path]::GetFullPath($extraFile) } else { [System.IO.Path]::GetFullPath((Join-Path $repo $extraFile)) }
    if (-not (Test-Path -LiteralPath $fullExtra -PathType Leaf)) { throw "No existe el overlay compose adicional: $extraFile" }
    $composeArgs += @('-f', $fullExtra)
  }
}

function Assert-BackupCompositionSafety {
  $rawCfg = & docker @($composeArgs + @('--profile', 'prepare', '--profile', 'install', 'config', '--format', 'json'))
  if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace(($rawCfg -join ''))) {
    throw 'No se pudo resolver la configuracion Compose de respaldo.'
  }
  $cfg = ($rawCfg -join "`n") | ConvertFrom-Json
  $checkServices = @('provision', 'migrate', 'api', 'web', 'proxy')
  if ($cfg.services.PSObject.Properties.Name -contains 'egress') { $checkServices += 'egress' }
  $images = @()
  foreach ($svcName in $checkServices) {
    $img = [string]$cfg.services.$svcName.image
    if ([string]::IsNullOrWhiteSpace($img)) { throw "Imagen vacia en servicio $svcName." }
    $images += $img
  }
  $distinct = @($images | Select-Object -Unique)
  if ($distinct.Count -ne 1) {
    throw ("Incompatibilidad de imagenes en servicios comerciales ($($distinct -join ', ')). Todos deben usar la misma imagen coherente.")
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
      throw 'Degradacion prohibida: el proyecto tiene contenedores candidatos 3c y no puedes ejecutar Backup/Verify/Rehydrate con lumaescommercial:2a.'
    }
    if (-not $AllowLegacy2A) {
      throw 'Overlay candidato requerido: provision/migrate resolverian a lumaescommercial:2a. Indica -ExtraComposeFiles con compose.commercial.identity-3c.yaml (o -AllowLegacy2A unicamente sobre instalaciones heredadas 2A).'
    }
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

function Read-RecoveryKey {
  $sec = Read-Host 'Clave independiente de recuperacion (43 caracteres base64url, sin eco)' -AsSecureString
  $k = ConvertFrom-SecurePlain $sec
  if ($k -notmatch '^[\w-]{43}$') { throw 'Formato invalido: debe tener exactamente 43 caracteres base64url sin relleno =.' }
  return $k
}

function Assert-ExternalDestination([string]$PathValue, [bool]$MustExist) {
  if ([string]::IsNullOrWhiteSpace($PathValue)) { throw 'Debes indicar -DestinationPath fuera del repositorio.' }
  $trimmed = $PathValue.Trim()
  if (-not [System.IO.Path]::IsPathRooted($trimmed) -or $trimmed -match '^[A-Za-z]:[^\\/]') {
    throw 'Debes indicar una ruta absoluta completa fuera del repositorio.'
  }
  $full = [System.IO.Path]::GetFullPath($trimmed)
  $repoBase = [System.IO.Path]::GetFullPath($repo).TrimEnd('\')
  $repoPrefix = $repoBase + '\'
  if ($full.TrimEnd('\').Equals($repoBase, [System.StringComparison]::OrdinalIgnoreCase) -or
      $full.StartsWith($repoPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw 'Prohibido guardar o leer respaldos dentro del repositorio.'
  }
  $root = [System.IO.Path]::GetPathRoot($full)
  if ([string]::IsNullOrWhiteSpace($root) -or -not (Test-Path -LiteralPath $root -PathType Container)) {
    throw "Unidad o raiz de destino no disponible: $root"
  }
  if ($MustExist) {
    if (-not (Test-Path -LiteralPath $full -PathType Leaf)) {
      throw "No existe el respaldo: $full"
    }
  } else {
    if (Test-Path -LiteralPath $full) {
      throw "El archivo ya existe (prohibido sobrescribir respaldos): $full"
    }
  }
  return $full
}

function Test-WritableDestination([string]$FilePath) {
  $parent = Split-Path -Parent $FilePath
  if (-not (Test-Path -LiteralPath $parent -PathType Container)) {
    New-Item -ItemType Directory -Path $parent -Force | Out-Null
  }
  $probe = Join-Path $parent ('.lumaes-write-probe-' + [System.IO.Path]::GetRandomFileName())
  try {
    $pfs = [System.IO.FileStream]::new($probe, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::Write, [System.IO.FileShare]::None)
    $pfs.Dispose()
  } finally {
    if (Test-Path -LiteralPath $probe) { Remove-Item -LiteralPath $probe -Force -ErrorAction SilentlyContinue }
  }
}

if ($Action -eq 'GenerateKey') {
  $bytes = New-Object byte[] 32
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
  $key = [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_')
  [Array]::Clear($bytes, 0, $bytes.Length)
  Write-Host 'Custodia esta clave en un gestor de contrasenas o caja fuerte SEPARADO del archivo .box:' -ForegroundColor Yellow
  Write-Output $key
  $key = $null
  exit 0
}

if ($Action -eq 'Backup') {
  Assert-BackupCompositionSafety
  $full = Assert-ExternalDestination $DestinationPath $false
  Test-WritableDestination $full

  $key = Read-RecoveryKey
  $reqJson = @{ key = $key } | ConvertTo-Json -Compress
  $createdFile = $false
  try {
    $boxRaw = $reqJson | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'backup'))
    $boxText = (@($boxRaw) -join '').Trim()
    if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($boxText) -or $boxText -notmatch '^v1\.[\w-]+\.[\w-]+\.[\w-]+$') {
      throw 'Generacion de respaldo rechazada.'
    }
    $verifyJson = @{ key = $key; box = $boxText } | ConvertTo-Json -Compress
    $verOutRaw = $verifyJson | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'verify'))
    $verOut = (@($verOutRaw) -join ' ').Trim()
    if ($LASTEXITCODE -ne 0 -or $verOut -notmatch '^restored\s+') { throw 'Verificacion automatica del respaldo fallida.' }

    $bytes = [System.Text.Encoding]::ASCII.GetBytes($boxText)
    $root = [System.IO.Path]::GetPathRoot($full)
    if ($root -match '^[A-Za-z]:\\$') {
      $drive = [System.IO.DriveInfo]::new($root)
      if ($drive.AvailableFreeSpace -lt ($bytes.Length + 65536)) {
        throw "Espacio libre insuficiente en destino $root."
      }
    }

    $fs = [System.IO.FileStream]::new($full, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::Write, [System.IO.FileShare]::None)
    $createdFile = $true
    try {
      $fs.Write($bytes, 0, $bytes.Length)
      $fs.Flush($true)
    } finally { $fs.Dispose() }
    Write-Host "Respaldo cifrado exportado y verificado: $full ($verOut, bytes=$($bytes.Length))" -ForegroundColor Green
  } catch {
    if ($createdFile -and (Test-Path -LiteralPath $full -PathType Leaf)) {
      Remove-Item -LiteralPath $full -Force -ErrorAction SilentlyContinue
    }
    throw
  } finally {
    $key = $null; $reqJson = $null; $verifyJson = $null; $boxRaw = $null; $boxText = $null; $bytes = $null
    [GC]::Collect()
  }
  exit 0
}

if ($Action -eq 'Verify') {
  Assert-BackupCompositionSafety
  $full = Assert-ExternalDestination $DestinationPath $true
  $box = ([System.IO.File]::ReadAllText($full, [System.Text.Encoding]::ASCII)).Trim()
  if ($box -notmatch '^v1\.[\w-]+\.[\w-]+\.[\w-]+$') { throw 'Formato o envolvente de respaldo invalida o incompleta.' }
  $key = Read-RecoveryKey
  $payload = @{ key = $key; box = $box } | ConvertTo-Json -Compress
  try {
    $outRaw = $payload | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'verify'))
    $out = (@($outRaw) -join ' ').Trim()
    if ($LASTEXITCODE -ne 0 -or $out -notmatch '^restored\s+') { throw 'Verificacion de respaldo rechazada.' }
    $info = Get-Item -LiteralPath $full
    Write-Host "Verificacion OK: $out file=$($info.FullName) bytes=$($info.Length) mtime=$($info.LastWriteTimeUtc.ToString('o'))" -ForegroundColor Green
  } finally {
    $key = $null; $payload = $null; $box = $null
    [GC]::Collect()
  }
  exit 0
}

if ($Action -eq 'Rehydrate') {
  Assert-BackupCompositionSafety
  $full = Assert-ExternalDestination $DestinationPath $true
  $box = ([System.IO.File]::ReadAllText($full, [System.Text.Encoding]::ASCII)).Trim()
  if ($box -notmatch '^v1\.[\w-]+\.[\w-]+\.[\w-]+$') { throw 'Formato o envolvente de respaldo invalida o incompleta.' }
  $key = Read-RecoveryKey
  $s1 = Read-Host 'Nueva contrasena OWNER para la instancia restaurada (>=20 caracteres)' -AsSecureString
  $s2 = Read-Host 'Confirma contrasena OWNER' -AsSecureString
  $p1 = ConvertFrom-SecurePlain $s1
  $p2 = ConvertFrom-SecurePlain $s2
  if ($p1.Length -lt 20 -or -not ($p1 -ceq $p2)) { $p1 = $null; $p2 = $null; throw 'Contrasena OWNER invalida.' }

  $restoreObj = @{ key = $key; box = $box; owner = $p1 }
  if ($DeferClient) {
    $restoreObj.deferClient = $true
  } else {
    $sc = Read-Host 'Client Secret de Mercado Libre (sin eco)' -AsSecureString
    $c = ConvertFrom-SecurePlain $sc
    if ($c -notmatch '^[!-~]+$') { $p1 = $null; $p2 = $null; $c = $null; throw 'Client Secret invalido.' }
    $restoreObj.client = $c
  }
  $restorePayload = $restoreObj | ConvertTo-Json -Compress
  $rehydratePayload = @{ key = $key; box = $box } | ConvertTo-Json -Compress
  $p1 = $null; $p2 = $null; $c = $null; $restoreObj = $null; $key = $null

  try {
    $restorePayload | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', 'provision', 'restore'))
    if ($LASTEXITCODE -ne 0) { throw 'provision restore rechazado.' }
    & docker @($composeArgs + @('--profile', 'install', 'up', '-d', '--no-recreate', '--wait', 'postgres'))
    if ($LASTEXITCODE -ne 0) { throw 'postgres no arranco.' }
    '{}' | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'migrate'))
    if ($LASTEXITCODE -ne 0) { throw 'migrate fallo.' }
    '{}' | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'guard'))
    if ($LASTEXITCODE -ne 0) { throw 'guard fallo.' }
    $out = $rehydratePayload | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'rehydrate'))
    if ($LASTEXITCODE -ne 0) { throw 'rehydrate fallo.' }
    Write-Host "Rehidratacion completada en modo DESHABILITADO/STOP: $out" -ForegroundColor Green
  } finally {
    $restorePayload = $null; $rehydratePayload = $null; $box = $null
    [GC]::Collect()
  }
}
