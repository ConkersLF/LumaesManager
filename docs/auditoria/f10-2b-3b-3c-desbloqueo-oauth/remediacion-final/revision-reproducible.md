# Revisión reproducible de imagen, POSIX y regresión

Todos los comandos siguientes fueron verificados directamente desde Windows PowerShell 5.1 con `D:` desbloqueado y Docker Desktop en modo Linux.

## 1. Verificación de imagen y controles POSIX (`13/13`)

~~~powershell
docker image inspect lumaescommercial:3c-identity-remediacion-02 --format '{{.Id}}'
docker run --rm --pull=never --network none -w /workspace/commercial lumaescommercial:3c-identity-remediacion-02 sha256sum admin.cjs common.cjs egress.cjs healthcheck.cjs oauth.cjs provision.cjs receiver.cjs scope-policy.cjs scope-review.cjs server.cjs guard.sql guard_v2.sql guard_v3.sql schema.sql
docker run --rm --pull=never --network none --read-only --user 0 --tmpfs /tmp --tmpfs /keys --tmpfs /prior -e SYNTHETIC_POSIX=1 -e ML_MODE=PREPARACION lumaescommercial:3c-identity-remediacion-02 node /workspace/commercial/verify-provision.test.cjs
~~~

## 2. Validación Compose (dry, sin tocar producción)

~~~powershell
docker compose -f infrastructure/docker/compose.commercial.yaml -f infrastructure/docker/compose.commercial.windows.yaml -f infrastructure/docker/compose.commercial.egress.yaml -f infrastructure/docker/compose.commercial.egress.windows.yaml -f infrastructure/docker/compose.commercial.identity-3c.yaml --profile prepare --profile egress --profile install config --images
~~~

## 3. Pruebas focalizadas Windows y compilación

~~~powershell
$env:APP_ENV='testing'
$env:RESOURCE_ENV='testing'
$env:ML_MODE='disabled'
pnpm.cmd build
pnpm.cmd typecheck
pnpm.cmd lint
.\node_modules\.bin\vitest.cmd run apps/api/test/oauth-candidate-audit-3c.test.ts apps/api/test/oauth-granular-audit-3c.test.ts
~~~

## 4. Regresión completa Linux en `lumaaudit155` (`46` archivos Vitest + `79` WireMock)

~~~powershell
$ErrorActionPreference = 'Continue'
$labelsJson = docker inspect lumaaudit155-api-1 --format '{{json .Config.Labels}}' | ConvertFrom-Json
$files = $labelsJson.'com.docker.compose.project.config_files'.Split(',')
$opts = @('--env-file', '.local/lumaaudit155/private.env', '-p', 'lumaaudit155')
foreach ($f in $files) { $opts += @('-f', $f) }
$optsWithSim = $opts + @('--profile', 'simulation')
$m = @()
foreach ($d in @('apps/api/test', 'infrastructure/commercial', 'infrastructure/docker', 'scripts')) {
  $m += @('-v', "${PWD}/${d}:/workspace/${d}:ro")
}
try {
  docker compose @optsWithSim up -d --wait postgres redis oauthfake wiremock localhost worker api web
  docker compose @optsWithSim stop inbox renew | Out-Null
  docker compose @opts restart redis | Out-Null
  docker compose @optsWithSim up -d --wait api web worker
  docker compose @optsWithSim run --rm --no-deps -T @m api pnpm exec vitest run --exclude infrastructure/commercial/verify-provision.test.cjs --no-file-parallelism --no-color
  docker compose @optsWithSim up -d --wait
  docker exec lumaaudit155-api-1 node /lab/lab.mjs test
} finally {
  docker compose @optsWithSim stop 2>&1 | Out-Null
}
~~~
