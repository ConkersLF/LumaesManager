param([ValidateSet('init','build','compile','database','migrations','services','types','lint','suite','recent','closeedge','basefixture','loginwindow','start','seed','test','check','stop','cut','resume','outage','browser','edge','monitor','scenarios','status')]$Action='status',
 [ValidateSet('normal','empty','exceptions')]$Data='normal',[switch]$Regression,[switch]$Audit,[ValidateRange(119,239)][int]$AuditBlock=119,[switch]$Pieces,[switch]$InteractiveF12)
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$project=if($Regression){'lumareg102'}else{'lumaui102'}
$block=if($Regression){116}else{115}
if($Audit){
 if(!$Regression -or $Action -in 'edge','browser','closeedge'){throw 'Solo auditoria privada'}
 $project="lumaaudit$AuditBlock"
 $block=$AuditBlock
}
if($InteractiveF12){
 if(!$Audit -or !$Regression -or !$Pieces -or $AuditBlock -ne 134 -or $Action -notin 'init','compile','database','migrations','services','status','stop'){throw 'F12 privado'}
 $project='lumaf12local'
}
$root=(Get-Location).Path
$base=Join-Path $root ".local/$project"
$state=Join-Path $base 'state'
$file=Join-Path $base 'private.env'
$image="${project}:test"
$opts=@('--env-file',$file,'-p',$project,'-f','compose.yaml','-f','infrastructure/docker/compose.simulator.yaml','-f','infrastructure/docker/compose.testing.yaml','-f','infrastructure/docker/compose.oauth.yaml','-f','infrastructure/docker/compose.vault.yaml','-f','infrastructure/docker/compose.inbox.yaml','-f',"$base/override.yaml",'--profile','simulation')
if($Audit){
 $overlay='infrastructure/docker/compose.audit.yaml'
 if($AuditBlock -ne 119){$overlay="$base/audit.yaml"}
 $opts+=@('-f',$overlay)
 if($Pieces){$opts+=@('-f','infrastructure/docker/compose.pieces.yaml')}
}
function Invoke-FrontendCompose {docker compose @opts @args;if($LASTEXITCODE){throw "Compose $($args[0])"}}
function Assert-Command {if($LASTEXITCODE){throw 'Docker'}}
if($Action -eq 'init'){
 if((Test-Path $base) -or (docker ps -aq --filter name=$project) -or (docker network ls -q --filter name=$project) -or (docker volume ls -q --filter name=$project)){throw 'Existing project'}
 Assert-Command
 $ranges=docker network inspect @(docker network ls -q) --format '{{range .IPAM.Config}}{{println .Subnet}}{{end}}'
 Assert-Command
 $ranges+=@(Get-NetRoute -AddressFamily IPv4|Select-Object -ExpandProperty DestinationPrefix)
 foreach($range in $ranges){
   if($range -match '^([0-9.]+)/(\d+)$' -and [int]$Matches[2] -gt 0){
    $bits=[Math]::Min(24,[int]$Matches[2])
    $a=[ipaddress]::Parse($Matches[1]).GetAddressBytes()
    $b=[ipaddress]::Parse("10.247.$block.0").GetAddressBytes()
    $same=$true
    for($i=0;$i -lt $bits;$i++){ $idx=[math]::Floor($i/8);if(($a[$idx] -bxor $b[$idx]) -band (128 -shr ($i%8))){$same=$false;break} }
    if($same){throw 'Network collision'}
   }
 }
 New-Item -ItemType Directory -Path $state|Out-Null
 $utf8NoBom=[Text.UTF8Encoding]::new($false)
 if($Audit -and $AuditBlock -ne 119){
  [IO.File]::WriteAllText("$base/audit.yaml",(Get-Content infrastructure/docker/compose.audit.yaml -Raw).Replace('10.247.119.',"10.247.$AuditBlock."),$utf8NoBom)
 }
 $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
 @('APP_ENV=testing','ML_MODE=disabled')+@(foreach($k in 'POSTGRES_PASSWORD','MIGRATION_PASSWORD','APP_DB_PASSWORD','REDIS_PASSWORD','SIM_KEY','F05_RANDOM','VAULT_MASTER','VAULT_PKCE','F07_RANDOM'){
  $k+'='+$(if($k.StartsWith('VAULT')){$bytes=New-Object byte[] 32;$rng.GetBytes($bytes);([BitConverter]::ToString($bytes)).Replace('-','')}else{[guid]::NewGuid().ToString('N')})
 })|Set-Content $file -Encoding ascii
 (@('services:')+@(foreach($svc in 'api','worker','web','localhost','migrate','oauthfake','renew','inbox'){
 "  ${svc}:`n    image: $image"
 if($svc -in 'api','web'){"    environment:`n      FRONTEND_TEST: private"}
 if($svc -eq 'api'){"    volumes:`n      - ./.local/$project/state:/frontend:ro"}
 })+@("networks:`n  private:`n    ipam:`n      config:`n        - subnet: 10.247.$block.0/24") -join "`n") + "`n" | ForEach-Object {[IO.File]::WriteAllText("$base/override.yaml",$_,$utf8NoBom)}
 'SNAPSHOT'|Set-Content "$state/gate" -Encoding ascii
}
foreach($line in Get-Content $file){if(Test-Path ("env:"+$line.Split('=')[0])){throw 'Conflicting environment'}}
$cfg=Invoke-FrontendCompose --profile tools config --format json|ConvertFrom-Json
if(!$cfg.networks.private.internal -or $cfg.networks.private.name -ne "${project}_private" -or $cfg.name -ne $project){throw 'network'}
if($Audit){
 foreach($network in $cfg.networks.psobject.Properties){
  if(!$network.Value.internal -or $network.Value.name -ne "${project}_$($network.Name)"){throw 'audit network'}
 }
 $ids=@(docker ps -aq --filter "label=com.docker.compose.project=$project")
 Assert-Command
 if($ids.Count){
  foreach($id in $ids){
   $labels=docker inspect --format '{{json .Config.Labels}}' $id|ConvertFrom-Json
   $wd=$labels.'com.docker.compose.project.working_dir'
   if(!$wd -or $wd.Replace('/','\') -ne $root){throw 'audit owner'}
  }
 }
 foreach($resource in 'testpg','testredis','engraving'){
  if(docker volume ls -q --filter "name=^${project}_${resource}$"){
   $vLabels=docker volume inspect --format '{{json .Labels}}' "${project}_$resource"|ConvertFrom-Json
   if($vLabels.'com.docker.compose.project' -ne $project){throw 'audit volume'}
  }
 }
}
foreach($entry in $cfg.services.psobject.Properties){
 $s=$entry.Value
 $expected=if(!$Audit){'private'}else{switch($entry.Name){
  'api' {'backend,private,simulator'}
  'worker' {'backend,simulator'}
  {$_ -in 'postgres','redis','inbox','renew','migrate'} {'backend'}
  'wiremock' {'simulator'}
  default {'private'}
 }}
 if($s.ports -or (($s.networks.psobject.Properties.Name|Sort-Object) -join ',') -ne $expected){throw "ports or networks $($entry.Name)"}
 foreach($v in $s.volumes){
 if($v.type -eq 'bind'){if(!$v.read_only -or !$v.source.StartsWith($root)){throw 'mount'}}
 elseif($Pieces -and $Audit -and $entry.Name -eq 'api' -and $v.source -eq 'engraving' -and $v.read_only -and $v.target -eq '/run/engraving' -and $cfg.volumes.engraving.name -eq "${project}_engraving"){continue}
 elseif($v.source -notin 'testpg','testredis' -or $cfg.volumes.($v.source).name -ne "${project}_$($v.source)"){throw 'volume'}
 }
}
foreach($k in 'api','worker','web','migrate','oauthfake','renew','inbox'){
 $s=$cfg.services.$k
 if($s.image -ne $image -or $s.environment.APP_ENV -ne 'testing' -or $s.environment.ML_MODE -ne 'disabled' -or ($k -notin 'web','oauthfake' -and $s.environment.DATABASE_URL -notlike '*@postgres-testing:5432/lumaes_test')){throw 'environment'}
}
switch($Action){
 'init' {"Initialized $project"}
 'compile' {
 docker build -f infrastructure/docker/Dockerfile -t $image .
 Assert-Command
 }
 'database' {Invoke-FrontendCompose up -d --no-build --wait --wait-timeout 120 postgres redis wiremock}
 'migrations' {
 Invoke-FrontendCompose run --rm -T --no-deps migrate
 Invoke-FrontendCompose run --rm -T --no-deps migrate sh -ec 'pnpm --filter @lumaes/database exec prisma migrate status'
 }
 'basefixture' {Invoke-FrontendCompose run --rm -T --no-deps api pnpm --filter @lumaes/database seed}
 'services' {Invoke-FrontendCompose up -d --no-build --wait --wait-timeout 150 api worker web oauthfake}
 'recent' {Invoke-FrontendCompose logs --no-color --tail 80 --timestamps postgres redis api web worker wiremock oauthfake}
 'closeedge' {
 if(!$Regression -and (docker ps -q --filter name=^/lumaui102-edge$ --filter label=lumaes.frontend=private)){
 docker stop lumaui102-edge
 Assert-Command
 }
 }
 'types' {if(!$Regression){throw 'Regression only'};Invoke-FrontendCompose exec -T api pnpm typecheck}
 'lint' {if(!$Regression){throw 'Regression only'};Invoke-FrontendCompose exec -T api pnpm lint}
 'loginwindow' {
 if(!$Regression){throw 'Regression only'}
 $key='lumaes-testing-sim:login:all'
 $count=Invoke-FrontendCompose exec -T redis redis-cli --raw GET $key
 if([int]$count -gt 10){
 $ttl=[int](Invoke-FrontendCompose exec -T redis redis-cli --raw TTL $key)
 if($ttl -eq -1 -or $ttl -gt 300){throw 'Unexpected login window'}
 if($ttl -ge 0){$ttl+2}
 }
 }
 'suite' {if(!$Regression){throw 'Regression only'};Invoke-FrontendCompose exec -T -e NO_COLOR=1 api pnpm exec vitest run --exclude infrastructure/commercial/verify-provision.test.cjs --no-file-parallelism --no-color}
 'build' {
 docker build --target deps -f infrastructure/docker/Dockerfile -t "${project}-deps:test" .
 Assert-Command
 docker build -f infrastructure/docker/Dockerfile -t $image .
 Assert-Command
 docker build -f infrastructure/docker/Dockerfile.monitor --build-arg "APP=$image" --build-arg "DEPS=${project}-deps:test" -t "${project}-browser:test" .
 Assert-Command
 }
 'start' {
 Invoke-FrontendCompose up -d --no-build --wait postgres redis wiremock
 Invoke-FrontendCompose run --rm -T --no-deps migrate
 Invoke-FrontendCompose run --rm -T --no-deps api pnpm --filter @lumaes/database seed
 Invoke-FrontendCompose up -d --no-build --wait api worker web oauthfake
 }
 'seed' {Invoke-FrontendCompose run --rm -T --no-deps -v "${base}:/output" -v "${root}/scripts/frontend-data.cjs:/workspace/scripts/frontend-data.cjs:ro" api node scripts/frontend-data.cjs $Data}
 {$_ -in 'monitor','check'} {
 if($Action -eq 'monitor' -and !$Regression){throw 'Regression only'}
 "services:`n  api:`n    image: ${project}-browser:test"|Set-Content "$base/browser.yaml"
 $opts+=@('-f',"$base/browser.yaml")
 if($Action -eq 'monitor'){Invoke-FrontendCompose run --rm --no-deps -T -v "${root}/scripts/monitor.cjs:/workspace/scripts/monitor.cjs:ro" api node scripts/monitor.cjs}
 else{
 $challenge=if($Regression){@('-v',"${state}:/challenge")}else{@()}
 Invoke-FrontendCompose run --rm --no-deps -T @challenge -v "${base}/admin.private.json:/account:ro" -v "${root}/scripts/frontend-check.cjs:/workspace/scripts/frontend-check.cjs:ro" api node scripts/frontend-check.cjs $Data}
 }
 'test' {
 if(!$Regression){throw 'Regression only'}
 Invoke-FrontendCompose exec -T api pnpm typecheck
 Invoke-FrontendCompose exec -T api pnpm lint
 Invoke-FrontendCompose exec -T api pnpm exec vitest run --exclude infrastructure/commercial/verify-provision.test.cjs --no-file-parallelism
 }
 'outage' {
 if(!$Regression){throw 'Regression only'}
 try{
 Invoke-FrontendCompose stop api
 $probe=@'
const test=async()=>{
 const value=require('node:crypto').randomBytes(32).toString('base64url');
 const res=await fetch('http://web:3000/api/admin/sales',{headers:{cookie:'lumaes_session='+value}});
 if(res.status!==503||(await res.json()).error!=='unavailable')throw Error();
 console.log('503 unavailable OK');
};
test().catch(()=>process.exit(1));
'@
 Invoke-FrontendCompose exec -T web node -e $probe
 }finally{Invoke-FrontendCompose up -d --no-build --wait api}
 }
 'scenarios' {if(!$Regression){throw 'Regression only'};Invoke-FrontendCompose exec -T api node /lab/lab.mjs test}
 'cut' {'STOP'|Set-Content "$state/gate" -Encoding ascii}
 'resume' {'SNAPSHOT'|Set-Content "$state/gate" -Encoding ascii}
 'stop' {
 if(!$Regression -and (docker ps -q --filter name=^/lumaui102-edge$ --filter label=lumaes.frontend=private)){docker stop lumaui102-edge}
 Invoke-FrontendCompose stop
 }
 {$_ -in 'edge','browser'} {
 if($Regression){throw 'UI only'}
 if(!(docker ps -q --filter name=^/lumaui102-edge$ --filter label=lumaes.frontend=private)){
 if(Get-NetTCPConnection -LocalPort 3447 -State Listen -ErrorAction SilentlyContinue){throw 'Port occupied'}
 if(!(docker network ls -q --filter name=^lumaui102_edge$)){
 docker network create --label lumaes.frontend=private --subnet 10.247.117.0/24 lumaui102_edge|Out-Null
 Assert-Command
 }
 if(((docker network inspect lumaui102_edge --format '{{json .Labels}}'|ConvertFrom-Json).'lumaes.frontend') -ne 'private'){throw 'edge network'}
 docker run -d --rm --name lumaui102-edge --label lumaes.frontend=private --network lumaui102_edge --network lumaui102_private -p 127.0.0.1:3447:3447 -e APP_ENV=testing -e ML_MODE=disabled $image node scripts/frontend-edge.cjs
 Assert-Command
 Start-Sleep 3
 }
 $pin=docker exec lumaui102-edge cat /dev/shm/pin
 Assert-Command
 if((docker port lumaui102-edge 3447/tcp) -ne '127.0.0.1:3447'){throw 'Puerto HTTPS'}
 if($pin -notmatch '^[a-zA-Z0-9+/]{43}=$'){throw 'pin'}
 if($Action -eq 'browser'){
 $exe=@(${env:ProgramFiles(x86)},$env:ProgramFiles,$env:LOCALAPPDATA)|ForEach-Object {Join-Path $_ 'Google/Chrome/Application/chrome.exe'}|Where-Object {Test-Path -LiteralPath $_}|Select-Object -First 1
 if(!$exe){throw 'Se requiere Google Chrome'}
 Start-Process -FilePath $exe -ArgumentList @("--user-data-dir=`"$base/browser-$([guid]::NewGuid())`"","--ignore-certificate-errors-spki-list=$pin",'--disable-background-networking','--no-first-run','--no-default-browser-check','https://127.0.0.1:3447/login')
 }
 }
 'status' {Invoke-FrontendCompose ps}
}
