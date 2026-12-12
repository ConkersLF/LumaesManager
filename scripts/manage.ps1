param(
  [Parameter(Mandatory, Position=0)]
  [ValidateSet('start','stop','status','logs','validate','migrate','seed','test','backup','restore')]
  [string]$Action,
  [ValidateSet('development','testing')][string]$Environment='development',
  [string]$BackupFile
)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$root=Split-Path $PSScriptRoot -Parent
Push-Location $root
$envFile='.env'
$composeArgs=@('-p','lumaes-manager','-f','compose.yaml')
if ($Environment -eq 'testing') {
  $envFile='.env.testing'
  $composeArgs=@('-p','lumaes-manager-test-f03','-f','compose.yaml','-f','infrastructure/docker/compose.testing.yaml')
}

function Compose {
  & docker compose --env-file $envFile @composeArgs @args
  if ($LASTEXITCODE -ne 0) { throw 'Falló Docker Compose. Revise la salida anterior.' }
}
function New-Password {
  $bytes=New-Object byte[] 32
  $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
  try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
  return [BitConverter]::ToString($bytes).Replace('-','').ToLowerInvariant()
}
function Initialize-Settings {
  if (Test-Path $envFile) { return }
  $vars=@("APP_ENV=$Environment",'ML_MODE=disabled')
  foreach ($key in 'POSTGRES_PASSWORD','MIGRATION_PASSWORD','APP_DB_PASSWORD','REDIS_PASSWORD') {
    $vars+= "$key=$(New-Password)"
  }
  $stream=[IO.File]::Open((Join-Path $root $envFile), 'CreateNew', 'Write', 'None')
  try { $bytes=[Text.Encoding]::UTF8.GetBytes(($vars -join [char]10)+[char]10); $stream.Write($bytes,0,$bytes.Length) }
  finally { $stream.Dispose() }
}
function Test-Ports {
  if ($Environment -eq 'testing') { return }
  $listeners=@([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners() | ForEach-Object Port)
  $ports=@{web=3000;api=3001;postgres=5434;redis=6380}
  foreach ($svc in $ports.Keys) {
    if ($listeners -contains $ports[$svc] -and !(Compose ps --status running -q localhost)) { throw "Puerto ocupado: $($ports[$svc])" }
  }
  if ($listeners -contains 8085) { Write-Warning 'Puerto reservado 8085 ocupado. Revisar antes de F3.' }
}
try {
  if ($Action -in 'start','validate') { Initialize-Settings }
  if ($Action -eq 'test' -and $Environment -ne 'testing') { throw 'Pruebas solo en testing' }
  if ($Environment -eq 'testing' -and $Action -in 'backup','restore') { throw 'Respaldos solo en development' }
  $settings=Get-Content -LiteralPath $envFile
  foreach ($name in 'APP_ENV','ML_MODE','APP_DB_PASSWORD','MIGRATION_PASSWORD','REDIS_PASSWORD','POSTGRES_PASSWORD','SIM_KEY') {
    if (Test-Path "Env:$name") { throw 'No se admiten sustituciones de configuración del proceso' }
  }
  $names=@($settings | Where-Object { $_ -match '^[A-Z_]+=' } | ForEach-Object { ($_ -split '=',2)[0] })
  if (@($names | Sort-Object -Unique).Count -ne $names.Count) { throw 'Variables duplicadas' }
  if ((@($settings -cmatch '^APP_ENV=') -join '') -cne "APP_ENV=$Environment" -or
      (@($settings -cmatch '^ML_MODE=') -join '') -cne 'ML_MODE=disabled' -or
      @($settings -cnotmatch '^(#.*|\s*|(APP_ENV|ML_MODE|POSTGRES_PASSWORD|MIGRATION_PASSWORD|APP_DB_PASSWORD|REDIS_PASSWORD|SIM_KEY)=[A-Za-z0-9_-]+)$').Count) {
    throw 'Configuración local incompatible'
  }
  switch ($Action) {
    'validate' { Compose config --quiet; Test-Ports }
    'start' {
      Compose config --quiet
      Test-Ports
      Compose build api
      Compose up -d --wait postgres redis
      Compose run --rm --no-deps migrate
      Compose up -d --no-build --wait api worker web localhost
      Compose exec -T api pnpm --filter @lumaes/database seed
    }
    'stop' { Compose stop localhost web api worker redis postgres }
    'status' { Compose ps --all }
    'logs' { Compose logs --tail 80 }
    'migrate' { Compose run --rm --no-deps migrate }
    'seed' { Compose exec -T api pnpm --filter @lumaes/database seed }
    'test' {
      Compose exec -T api pnpm typecheck
      Compose exec -T api pnpm lint
      Compose exec -T api pnpm test
    }
    'backup' {
      $dir=New-Item -ItemType Directory -Force backups
      $name='lumaes-'+[guid]::NewGuid().ToString('N')+'.dump'
      $dest=Join-Path $dir.FullName $name
      Compose exec -T postgres pg_dump -U postgres -d lumaes -Fc -f "/tmp/$name"
      Compose exec -T postgres pg_restore --list "/tmp/$name" | Out-Null
      Compose cp "postgres:/tmp/$name" $dest
      Compose exec -T postgres rm -- "/tmp/$name"
      (Get-FileHash -Algorithm SHA256 $dest).Hash | Set-Content -Encoding ascii "$dest.sha256"
      Write-Output $dest
    }
    'restore' {
      if (!$BackupFile) {throw 'Indique -BackupFile con la ruta al respaldo del proyecto.'}
      $path=(Resolve-Path -LiteralPath $BackupFile).Path
      if ((Split-Path $path -Parent) -ne (Join-Path $root 'backups') -or [IO.Path]::GetExtension($path) -ne '.dump') {throw 'Se requiere un dump de backups/.'}
      if ((Get-FileHash $path).Hash -ne (Get-Content -Raw "$path.sha256").Trim()) {throw 'Checksum incorrecto'}
      $id=[guid]::NewGuid().ToString('N')
      $target="restore_$id"
      Compose cp $path "postgres:/tmp/$id.dump"
      Compose exec -T postgres createdb -U postgres -T template0 $target
      Compose exec -T postgres pg_restore -U postgres --single-transaction --exit-on-error -d $target "/tmp/$id.dump"
      Compose exec -T postgres rm -- "/tmp/$id.dump"
      Write-Output "Restauración en $target"
    }
  }
} finally { Pop-Location }
