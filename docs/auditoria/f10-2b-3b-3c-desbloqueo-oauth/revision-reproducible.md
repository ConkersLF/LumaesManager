# Revision reproducible

Desde la raíz local en PowerShell, en una consola nueva de pruebas, verificar primero la imagen con [sus huellas](imagen-candidata.md). El laboratorio requiere Docker, la imagen local de PostgreSQL de lumaaudit155 y scripts/verify-identity-3c.cjs del árbol de trabajo. No reutilizar una base existente. El script se monta solo en el contenedor de pruebas. Conserva la base sintética detenida, incluidas las restauraciones. Para evitar borrar almacenamiento el arnés intercepta el DROP de Verify. El transporte simulado no abre conexiones externas.

~~~powershell
docker image inspect lumaescommercial:3c-identity-49421b6-01 --format '{{.Id}}'
docker run --rm --pull=never --network none -w /workspace/commercial lumaescommercial:3c-identity-49421b6-01 sha256sum admin.cjs scope-policy.cjs scope-review.cjs oauth.cjs egress.cjs
docker run --rm --pull=never --network none --read-only --user 0 --tmpfs /tmp --tmpfs /keys --tmpfs /prior -e SYNTHETIC_POSIX=1 -e ML_MODE=PREPARACION lumaescommercial:3c-identity-49421b6-01 node /workspace/commercial/verify-provision.test.cjs
$net='luma3c'+[guid]::NewGuid().ToString('N').Substring(0,10)
$env:LAB_PASSWORD=[guid]::NewGuid().ToString('N')
$env:POSTGRES_PASSWORD=$env:LAB_PASSWORD
$pg=docker inspect lumaaudit155-postgres-1 --format '{{.Image}}'
if(!$pg){throw 'postgres image'}
docker network create --internal $net
if($LASTEXITCODE){throw 'network'}
docker run -d --pull=never --name "$net-pg" --network $net --network-alias postgres -e POSTGRES_DB=quarantine -e POSTGRES_PASSWORD $pg
if($LASTEXITCODE){throw 'postgres'}
try {
 Start-Sleep -Seconds 5
 docker run --rm --pull=never --network $net -e LAB_PASSWORD -e SYNTHETIC_3C=private-empty-pg -e LUMAES_IDENTITY_REVIEW=candidate-3c -v "${PWD}/scripts/verify-identity-3c.cjs:/workspace/commercial/verify.cjs:ro" -w /workspace/commercial lumaescommercial:3c-identity-49421b6-01 node verify.cjs
 if($LASTEXITCODE){throw 'test'}
} finally {
 docker stop "$net-pg"
 $env:LAB_PASSWORD=$null
 $env:POSTGRES_PASSWORD=$null
}
~~~

Para la regresión, con los servicios privados de lumaaudit155 saludables y sin ejecuciones concurrentes, usar:

~~~powershell
$files=(docker inspect lumaaudit155-api-1 --format '{{index .Config.Labels "com.docker.compose.project.config_files"}}').Split(',')
$opts=@('--env-file','.local/lumaaudit155/private.env','-p','lumaaudit155')
foreach($f in $files){$opts+=@('-f',$f)}
$m=@();foreach($f in @('apps/api/test','infrastructure/commercial')){$m+=@('-v',"${PWD}/${f}:/workspace/${f}:ro")}

docker compose @opts run --rm --no-deps -T @m api pnpm exec vitest run --exclude infrastructure/commercial/verify-provision.test.cjs --no-file-parallelism --no-color
docker exec lumaaudit155-api-1 node /lab/lab.mjs test
~~~
