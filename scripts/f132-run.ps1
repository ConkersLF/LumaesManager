param([ValidateSet('setup','up','grant','short','start','provider','agent','check','revoke','stop','web','mode','status')]$Action132,[string]$Value)
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
. ./scripts/frontend-testing.ps1 status -Regression -Audit -AuditBlock 139 -Pieces
if($project -ne 'lumaaudit139'){throw 'scope'}
$opts+=@('-f',"$base/operational.yaml")
$common=@('--label','com.lumaes.audit=139','-e','APP_ENV=testing','-e','ML_MODE=disabled','--cap-drop=ALL','--security-opt=no-new-privileges')
$service=@('--network','none','--read-only','-v','lumaaudit139_identity:/identity:ro','-v','lumaaudit139_ipc:/ipc:ro','-v',"${root}/scripts/f132-agent.cjs:/agent.cjs:ro")
function Stop-SalesContainer($id){
 if((docker ps -q --filter "name=^/$id$" --filter 'label=com.lumaes.audit=139')){docker stop $id;Assert-Command}
}
switch($Action132){
 'setup' {
 foreach($n in 'identity','ipc','trust','tls'){
  $v="lumaaudit139_$n"
  if((docker volume ls -q) -contains $v){throw 'existing'}
  docker volume create --label com.lumaes.audit=139 $v
 }
 docker run --rm --network none --user 0 -v lumaaudit139_identity:/identity -v lumaaudit139_ipc:/ipc -v lumaaudit139_control:/control -v lumaaudit139_tls:/tls -v lumaaudit139_trust:/trust $image node -e 'const fs=require("fs"),{privateKey,publicKey}=require("crypto").generateKeyPairSync("ed25519");fs.writeFileSync("/identity/key",privateKey.export({type:"pkcs8",format:"pem"}),{flag:"wx",mode:0o400});fs.writeFileSync("/control/operational.pub",publicKey.export({type:"spki",format:"der"}).toString("base64url"));require("child_process").execFileSync("openssl",["req","-x509","-newkey","rsa:2048","-nodes","-days","2","-subj","/CN=provider.contract.test","-addext","subjectAltName=DNS:provider.contract.test","-keyout","/tls/key","-out","/tls/cert"],{stdio:"ignore"});fs.copyFileSync("/tls/cert","/trust/cert");fs.writeFileSync("/tls/mode","normal");for(const f of ["/ipc","/tls/key","/tls/mode","/identity/key"])fs.chownSync(f,1000,1000)'
 Assert-Command
 }
 'up' {Invoke-FrontendCompose up -d --no-build --wait api web}
 'web' {Invoke-FrontendCompose stop web}
 {$_ -in 'grant','short','revoke'} {
 docker run --rm @common --network lumaaudit139_private -v "${base}/admin.private.json:/account:ro" -v lumaaudit139_ipc:/ipc -v "${root}/scripts/f132-admin.cjs:/admin.cjs:ro" $image node /admin.cjs $Action132
 Assert-Command
 }
 'start' {
 $conf=(docker compose @opts config --format json|ConvertFrom-Json).services.api.environment
 $keys='APP_ENV','RESOURCE_ENV','ML_MODE','DATABASE_URL','REDIS_PASSWORD','SIM_BASE_URL','FRONTEND_TEST'
 $keys|ForEach-Object {if(!$conf.$_){throw "missing $_"};"$_=$($conf.$_)"}|Set-Content "$base/mediator.env" -Encoding ascii
 docker run -d --rm @common --name lumaaudit139-mediator --network lumaaudit139_backend --read-only --env-file "$base/mediator.env" -v lumaaudit139_fixture:/fixture:ro -v lumaaudit139_control:/frontend:ro -v lumaaudit139_trust:/trust:ro -v lumaaudit139_ipc:/ipc -v "${root}/scripts/f132-broker.cjs:/broker.cjs:ro" $image node /broker.cjs
 Assert-Command
 }
 'provider' {
 docker run -d --rm @common --name lumaaudit139-provider --network container:lumaaudit139-mediator --read-only -v lumaaudit139_tls:/tls:ro -v "${root}/scripts/f132-provider.cjs:/provider.cjs:ro" $image node /provider.cjs
 Assert-Command
 }
 'mode' {
 if($Value -notin 'normal','old','cancel','partial','down','hold','empty'){throw 'mode'}
 docker run --rm @common --network none -v lumaaudit139_tls:/tls $image node -e 'require("fs").writeFileSync("/tls/mode",process.argv[1])' $Value
 Assert-Command
 }
 'agent' {
 docker run -d --rm @common @service --name lumaaudit139-agent $image node /agent.cjs
 Assert-Command
 }
 'check' {
 docker run --rm @common @service -v "${root}/scripts/f132-check.cjs:/check.cjs:ro" $image node /check.cjs $Value
 Assert-Command
 }
 'stop' {foreach($id in 'lumaaudit139-agent','lumaaudit139-provider','lumaaudit139-mediator'){Stop-SalesContainer $id}}
}
