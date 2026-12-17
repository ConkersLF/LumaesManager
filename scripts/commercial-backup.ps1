# Respaldo cifrado externo y verificacion de recuperacion para la instancia comercial en Windows.
# La clave independiente (32 bytes base64url) nunca se guarda junto al respaldo ni se pasa en argumentos CLI.
param(
  [ValidateSet('GenerateKey', 'Backup', 'Verify', 'Rehydrate')]
  [string]$Action = 'Verify',
  [string]$DestinationPath = '',
  [string]$ProjectName = 'lumaescommercial',
  [switch]$DeferClient,
  [bool]$WithWindowsSubnets = $true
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
  $full = [System.IO.Path]::GetFullPath($PathValue)
  if ($full.StartsWith($repo, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw 'Prohibido guardar o leer respaldos dentro del repositorio.'
  }
  if ($MustExist -and -not (Test-Path -LiteralPath $full -PathType Leaf)) {
    throw "No existe el respaldo: $full"
  }
  if (-not $MustExist -and (Test-Path -LiteralPath $full)) {
    throw "El archivo ya existe (prohibido sobrescribir respaldos): $full"
  }
  return $full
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
  $full = Assert-ExternalDestination $DestinationPath $false
  $parent = Split-Path -Parent $full
  if (-not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }

  $key = Read-RecoveryKey
  $reqJson = @{ key = $key } | ConvertTo-Json -Compress
  try {
    $box = $reqJson | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'backup'))
    if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($box) -or -not $box.StartsWith('v1.')) {
      throw 'Generacion de respaldo rechazada.'
    }
    $verifyJson = @{ key = $key; box = $box.Trim() } | ConvertTo-Json -Compress
    $verOut = $verifyJson | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'verify'))
    if ($LASTEXITCODE -ne 0) { throw 'Verificacion automatica del respaldo fallida.' }

    $fs = [System.IO.FileStream]::new($full, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::Write, [System.IO.FileShare]::None)
    try {
      $bytes = [System.Text.Encoding]::ASCII.GetBytes($box.Trim())
      $fs.Write($bytes, 0, $bytes.Length)
      $fs.Flush($true)
    } finally { $fs.Dispose() }
    Write-Host "Respaldo cifrado exportado y verificado: $full ($verOut)" -ForegroundColor Green
  } finally {
    $key = $null; $reqJson = $null; $verifyJson = $null; $box = $null
    [GC]::Collect()
  }
  exit 0
}

if ($Action -eq 'Verify') {
  $full = Assert-ExternalDestination $DestinationPath $true
  $box = ([System.IO.File]::ReadAllText($full, [System.Text.Encoding]::ASCII)).Trim()
  $key = Read-RecoveryKey
  $payload = @{ key = $key; box = $box } | ConvertTo-Json -Compress
  try {
    $out = $payload | & docker @($composeArgs + @('run', '--no-deps', '--rm', '-T', 'migrate', 'verify'))
    if ($LASTEXITCODE -ne 0) { throw 'Verificacion de respaldo rechazada.' }
    Write-Host "Verificacion OK: $out" -ForegroundColor Green
  } finally {
    $key = $null; $payload = $null; $box = $null
    [GC]::Collect()
  }
  exit 0
}

if ($Action -eq 'Rehydrate') {
  $full = Assert-ExternalDestination $DestinationPath $true
  $box = ([System.IO.File]::ReadAllText($full, [System.Text.Encoding]::ASCII)).Trim()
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
    & docker @($composeArgs + @('--profile', 'install', 'up', '-d', '--wait', 'postgres'))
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
