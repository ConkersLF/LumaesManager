# Aprovisionamiento privado e interactivo del entorno comercial Lumaes Manager (Windows + Docker Desktop).
# Nunca pasa secretos por argumentos CLI, variables de entorno ni archivos versionados: usa unicamente stdin en memoria.
param(
  [ValidateSet('Provision', 'InstallTunnelJson', 'InstallClientSecret', 'Status')]
  [string]$Action = 'Provision',
  [string]$ProjectName = 'lumaescommercial',
  [string]$TunnelJsonPath = '',
  [switch]$ReplaceTunnelJson,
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
  $script = 'set -e; stat -c "%u:%g %a %n" /keys/web/config /keys/api/config /keys/api/vault_keys /keys/receiver/config /keys/proxy/config /keys/admin/config; if [ -f /keys/api/client ]; then stat -c "%u:%g %a %n" /keys/api/client; else echo "client_deferred=true"; fi; if [ -f /keys/tunnel/proxy.crt ]; then stat -c "%u:%g %a %n" /keys/tunnel/proxy.crt; fi; if [ -f /keys/tunnel/tunnel.json ]; then stat -c "%u:%g %a %n" /keys/tunnel/tunnel.json; fi'
  $checkArgs = $composeArgs + @('run', '--no-deps', '--rm', '--entrypoint', 'sh', '-T', 'provision', '-c', $script)
  $out = & docker @checkArgs
  if ($LASTEXITCODE -ne 0) { throw 'Fallo la verificacion POSIX de permisos en volumenes Linux.' }
  Write-Host 'Permisos POSIX verificados en volumenes Docker:' -ForegroundColor Green
  $out | ForEach-Object { Write-Host "  $_" }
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
  Test-SecretVolumePermissions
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
  Test-SecretVolumePermissions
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
