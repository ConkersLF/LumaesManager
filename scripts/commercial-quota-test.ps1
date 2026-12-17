# Prueba de cuotas de preserve() en un PostgreSQL efimero SIN volumenes (tmpfs) y SIN red.
# No toca ningun volumen ni contenedor existente. Usa el schema.sql/guard.sql/guard_v2.sql reales.
$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot
$name = 'lumquota-eph'
$image = 'postgres:18-bookworm@sha256:e742a2668255221388004f3a42b6150a2103f5054ab3a4a93ae9e4f01e551c35'
docker rm -f $name 2>$null | Out-Null
docker run -d --name $name --network none --tmpfs /var/lib/postgresql:rw,size=2g `
  -e POSTGRES_PASSWORD=ephemeral-not-secret -e POSTGRES_DB=quarantine `
  -v "$repo/infrastructure/commercial:/c:ro" -v "$repo/scripts/commercial-quota-test.sql:/q.sql:ro" $image | Out-Null
try {
  for ($i = 0; $i -lt 60; $i++) {
    docker exec $name pg_isready -U postgres -d quarantine 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) { Start-Sleep -Seconds 2; break }
    Start-Sleep -Seconds 1
  }
  docker exec -i $name psql -U postgres -d quarantine -f /q.sql
  if ($LASTEXITCODE -ne 0) { throw 'quota test failed' }
} finally {
  docker rm -f $name 2>$null | Out-Null   # contenedor efimero propio; tmpfs desaparece con el, sin volumenes.
}
