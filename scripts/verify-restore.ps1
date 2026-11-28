param([Parameter(Mandatory)][ValidatePattern('^restore_[0-9a-f]{32}$')][string]$Database)
$ErrorActionPreference='Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
  function Fingerprint([string]$Name) {
    $result=Get-Content -Raw scripts/fingerprint.sql | docker compose -p lumaes-manager -f compose.yaml exec -T postgres psql -X -qAt -U postgres -d $Name
    if ($LASTEXITCODE -ne 0 -or !$result) { throw "Fallo al leer $Name" }
    return $result
  }
  $original=Fingerprint 'lumaes'
  $restored=Fingerprint $Database
  if (Compare-Object $original $restored) { throw 'Difieren tablas, conteos o contenido. Verifique si hubo escrituras posteriores al respaldo.' }
  Write-Output "Verificadas $($restored.Count) tablas con sus conteos y huellas de contenido en $Database"
} finally { Pop-Location }
