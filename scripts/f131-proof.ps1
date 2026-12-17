param([switch]$Setup)
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
. ./scripts/frontend-testing.ps1 status -Regression -Audit -AuditBlock 138 -Pieces
if($project -ne 'lumaaudit138'){throw 'scope'}
$volume='lumaaudit138_control'
if($Setup){
 if(!(Test-Path "$state/epoch")){[guid]::NewGuid().ToString()|Set-Content "$state/epoch" -Encoding ascii}
 if((docker volume ls -q) -contains $volume){throw 'existing'}
 docker volume create --label com.docker.compose.project=lumaaudit138 $volume
 docker run --rm --network none --user 0 -v "${volume}:/control" -v "${state}:/in:ro" $image node -e 'const f=require("fs");for(const k of ["gate","binding","epoch"]){f.copyFileSync("/in/"+k,"/control/"+k);f.chmodSync("/control/"+k,0o644);f.chownSync("/control/"+k,1000,1000)}f.chownSync("/control",1000,1000)'
 Assert-Command
}
@"
services:
  api:
    volumes:
      - control:/frontend:ro
volumes:
  control:
    name: lumaaudit138_control
    external: true
"@|Set-Content "$base/operational.yaml" -Encoding utf8NoBOM
$opts+=@('-f',"$base/operational.yaml")
Invoke-FrontendCompose up -d --wait --no-build api web
$sync=New-Item -ItemType Directory "$base/proof-$([guid]::NewGuid())"
$runner="lumaaudit138-proof-$([guid]::NewGuid().ToString('N'))"
function Wait-Stage($name){
 $end=(Get-Date).AddSeconds(200)
 while(!(Test-Path "$sync/$name")){
  if((docker inspect --format '{{.State.Running}}' $runner) -ne 'true' -or (Get-Date) -gt $end){throw "before $name"}
  Start-Sleep -Milliseconds 500
 }
}
function Complete-Stage($name){Set-Content "$sync/$name.ok" 'ok'}
$count=[int](docker exec lumaaudit138-redis-1 redis-cli GET lumaes-testing-sim:login:all)
$ttl=[int](docker exec lumaaudit138-redis-1 redis-cli TTL lumaes-testing-sim:login:all)
"Window $count $ttl"
if($count -gt 3 -and $ttl -ge 0){Start-Sleep ($ttl+2)}
Invoke-FrontendCompose run -d --name $runner --no-deps -e F131_AUDIT=lumaaudit138 -v "${root}/scripts/f131-proof.cjs:/proof.cjs:ro" -v "${base}/admin.private.json:/account:ro" -v "${volume}:/control" -v "${sync}:/sync" api node /proof.cjs
try{
 Wait-Stage offline
 try{
  Invoke-FrontendCompose stop web redis
  Complete-Stage offline
  Wait-Stage online
 }finally{Invoke-FrontendCompose up -d --wait --no-build redis api web}
 Complete-Stage online
 Wait-Stage expire
 'UPDATE "OperationalGrant" SET issued=clock_timestamp()-interval ''2 minutes'', expires=clock_timestamp()-interval ''1 minute'' WHERE revoked IS NULL;'|docker exec -i lumaaudit138-postgres-1 psql -U postgres -X -v ON_ERROR_STOP=1 -d lumaes_test
 Assert-Command
 Complete-Stage expire
 if((docker wait $runner) -ne '0'){throw 'proof'}
}finally{
 docker logs --tail 4 $runner
 if((docker inspect --format '{{.State.Running}}' $runner) -eq 'true'){docker stop $runner}
}

