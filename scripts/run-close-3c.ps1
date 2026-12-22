param([ValidateSet('None','api','egress','Stop','Operators','Expiry','Persistence')][string]$Fault='None')
$ErrorActionPreference='Stop'
$repo=(Get-Location).Path
$project='lc3'+[guid]::NewGuid().ToString('N').Substring(0,9)
$env:LAB_SCRIPT="$repo/scripts/lab-close-3c.cjs"
$env:LAB_POSTGRES=docker inspect lumaaudit155-postgres-1 --format '{{.Image}}'
$env:PG_PASS=node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
$files=@('infrastructure/docker/compose.commercial.close-3c.yaml','scripts/lab-close-3c.yaml')
$co=@('compose','-p',$project,'-f','infrastructure/docker/compose.commercial.yaml','-f','infrastructure/docker/compose.commercial.egress.yaml','-f',$files[0],'-f',$files[1],'--profile','install','--profile','prepare','--profile','egress')
function Control([string]$action) {
 powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& './scripts/commercial-control.ps1' -Action $action -ProjectName $project -WithWindowsSubnets `$false -ExtraComposeFiles @('infrastructure/docker/compose.commercial.close-3c.yaml','scripts/lab-close-3c.yaml')"
}
function Query([string]$sql){
 $result=docker @co exec -T testdb psql -v ON_ERROR_STOP=1 -U postgres quarantine -Atqc $sql
 if($LASTEXITCODE){throw 'query'}
 return $result
}
function Ids {
 $ids=docker @co ps -q api web egress
 if($ids.Count -ne 3){throw 'services missing'}
 return ($ids -join '/')
}
function Begin-Delayed([int]$delay){
 docker @co exec -d api node /lab.cjs run-e2e $delay
 for($i=0;$i -lt 30;$i++){
  if((Query "select count(*) from auth_windows where status='active' and me_calls=1") -eq '1'){return}
  Start-Sleep -Milliseconds 200
 }
 throw 'no admitted me'
}
function LegacyCase {
  $before=Ids
  Query "insert into flows(state,session_hash,browser_hash,generation,expires,status) values('legacy-pending','demo','demo',1,now()+interval '1 hour','exchanging')"
  # Reproduce the earlier loop against the original admin and the real lab services.
  $old='lumaescommercial:3c-identity-remediacion-02'
  for($i=0;$i -le 5;$i++){
    if($i){Start-Sleep 2}
    $r=docker run --rm --pull=never --network "${project}_lab" -v "${project}_fixture:/labsecrets:ro" -v "${env:LAB_SCRIPT}:/lab.cjs:ro" -e SYNTHETIC_CLOSE=isolated $old node /lab.cjs close-auth
    if($LASTEXITCODE){throw 'old report'}
    $report=$r|ConvertFrom-Json
    if(!$report.inFlightExchanging){throw 'old incident not reproduced'}
  }
  docker @co up -d --no-deps --force-recreate --wait egress api web
  if($LASTEXITCODE -or $before -eq (Ids)){throw 'legacy recreation'}
  'LEGACY_RECREATED_WITH_PENDING'
}
function Expect-Blocked([string]$action){
 $before=Ids
 Control $action
 if(!$LASTEXITCODE -or $before -ne (Ids)){throw "not blocked $action"}
}
function Incidents {
 docker @co up -d --no-deps egress
 if($LASTEXITCODE){throw 'egress restart'}
 Query "insert into flows(state,session_hash,browser_hash,generation,expires,status,reason) values('reject-demo','x','x',1,now(),'rejected','identity_mismatch'); insert into auth_windows(window_id,generation,seller,allowed_ops,expires_at,status,token_calls,me_calls,close_reason) select gen_random_uuid(),generation,seller,array['oauth_exchange','users_me'],now(),'consumed',1,1,'flow:reject-demo' from installation;"
 Control CloseAuthWindow
 if($LASTEXITCODE){throw 'deterministic rejection'}
 Query "insert into auth_windows(window_id,generation,seller,allowed_ops,expires_at,status,token_calls,me_calls,close_reason) select gen_random_uuid(),generation,seller,array['oauth_exchange','users_me'],now(),'consumed',1,0,'flow:missing-demo' from installation"
 Expect-Blocked EgressDown
 Query "insert into flows(state,session_hash,browser_hash,generation,expires,status,reason) values('missing-demo','x','x',1,now(),'uncertain','uncertain')"
 Expect-Blocked CloseAuthWindow
 if((Query "select count(*) from auth_windows aw where token_calls>0 and not exists(select from flows f where f.generation=aw.generation and f.status='held')") -ne '0'){throw 'legacy false reconciliation'}
 'PRIOR_HELD_MASKED_UNCERTAIN_IN_OLD_QUERY'
 docker @co stop testdb
 try { Expect-Blocked EgressDown } finally { docker @co start testdb }
 Start-Sleep 3
 LegacyCase
 docker @co run --rm --no-deps -T migrate stop
 if($LASTEXITCODE -or (Query "select generation from installation where stopped") -ne '2'){throw 'STOP'}
 if((Query "select count(*) from flows where tokens is not null") -ne '0'){throw 'STOP custody'}
 'STOP_OK'
}
try {
"LAB=$project"
docker @co up -d --no-deps testdb
if($LASTEXITCODE){throw 'database'}
Start-Sleep 5
docker @co run --rm --no-deps -T -u 0 -e PG_PASS migrate setup-db
if($LASTEXITCODE){throw 'setup'}
$env:ML_MODE='AUTORIZACION_PUNTUAL'
docker @co up -d --no-deps mlfake egress api web
if($LASTEXITCODE){throw 'services'}
$env:ML_MODE=$null
Start-Sleep 2
if($Fault -ne 'None'){
 if($Fault -eq 'Operators'){Begin-Delayed 4500}else{Begin-Delayed 9000}
 if($Fault -eq 'Expiry'){
  Query "update auth_windows set opened_at=now()-interval '5 minutes',expires_at=now()-interval '1 second' where status='active'"
  Start-Sleep 13
  Control CloseAuthWindow
  if($LASTEXITCODE -or (Query "select count(*) from flows where status='held'") -ne '1'){throw 'expiry'}
  'EXPIRY_HELD_OK'
 } elseif($Fault -eq 'Persistence'){
  Query "alter table flows add constraint fail_custody check(tokens is null)"
  Start-Sleep 13
  Expect-Blocked CloseAuthWindow
  if((Query "select count(*) from flows where status='uncertain' and tokens is null") -ne '1'){throw 'custody failure'}
  'PERSISTENCE_UNCERTAIN_OK'
 } elseif($Fault -eq 'Stop'){
  docker @co run --rm --no-deps -T migrate stop
  if($LASTEXITCODE){throw 'STOP'}
  Start-Sleep 13
  if((Query "select generation from installation where stopped") -ne '2' -or (Query "select count(*) from flows where tokens is not null") -ne '0'){throw 'old generation persisted'}
  'STOP_GENERATION_OK'
 } elseif($Fault -eq 'Operators'){
  $command="& './scripts/commercial-control.ps1' -Action CloseAuthWindow -ProjectName $project -WithWindowsSubnets `$false -ExtraComposeFiles @('infrastructure/docker/compose.commercial.close-3c.yaml','scripts/lab-close-3c.yaml')"
  $child=Start-Process powershell.exe -WindowStyle Hidden -WorkingDirectory $repo -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-Command',$command) -PassThru
  for($i=0;$i -lt 24;$i++){
   if((Query 'select mode from installation') -eq 'PREPARACION'){break}
   Start-Sleep -Milliseconds 200
  }
  foreach($a in @('CloseAuthWindow','OpenAuthWindow','EgressDown')){
   $r=try { & ./scripts/commercial-control.ps1 -Action $a -ProjectName $project -WithWindowsSubnets $false -ExtraComposeFiles $files 2>&1 | Out-String } catch { "$_" }
   if($r -notmatch 'ADMIN_TRANSITION_BUSY'){throw "mutex missing $a $r"}
  }
  $child.WaitForExit()
  if($child.ExitCode -ne 0){throw "first close code $($child.ExitCode)"}
  if((Query "select count(*) from flows where status='held'") -ne '1'){throw 'no custody'}
  'OPERATORS_SERIALIZED'
 } else {
  docker @co kill $Fault
  if($LASTEXITCODE){throw 'fault'}
  Start-Sleep 3
  Control CloseAuthWindow
  if(!$LASTEXITCODE){throw 'fault reported clean'}
  Control EgressDown
  if(!$LASTEXITCODE){throw 'unsafe after crash'}
  Query "select status from flows"
  "FAULT_BLOCKED_$Fault"
 }
 return
}
docker @co exec -T api node /lab.cjs run-e2e 0
if($LASTEXITCODE){throw 'flow'}
Control CloseAuthWindow
if($LASTEXITCODE){throw 'initial close'}
Start-Sleep 2
$before=Ids
Begin-Delayed 26000
Control CloseAuthWindow
if(!$LASTEXITCODE -or $before -ne (Ids)){throw 'unsafe close'}
if((Query "select mode from installation") -ne 'PREPARACION'){throw 'admission open'}
Control EgressDown
if(!$LASTEXITCODE -or $before -ne (Ids)){throw 'unsafe down'}
Control OpenAuthWindow
if(!$LASTEXITCODE -or $before -ne (Ids)){throw 'unsafe open'}
"BLOCKED_IDS_UNCHANGED"
for($i=0;$i -lt 45;$i++){
 if((Query "select count(*) from flows where status='exchanging'") -eq '0'){break}
 Start-Sleep -Milliseconds 500
}
if((Query "select count(*) from flows where status='held'") -eq '0'){throw 'no custody'}
Control CloseAuthWindow
if($LASTEXITCODE){throw 'recheck'}
"RECHECK_OK"
Start-Sleep 2
Begin-Delayed 2000
Control CloseAuthWindow
if($LASTEXITCODE){throw 'normal drain'}
docker @co exec -T api node /lab.cjs backup
if($LASTEXITCODE){throw 'verify'}
$net2=$project+'restore'
docker network create --internal $net2
if($LASTEXITCODE){throw 'restore network'}
$env:POSTGRES_PASSWORD=node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
docker run -d --pull=never --name "$net2-pg" --network $net2 --network-alias postgres -e POSTGRES_DB=quarantine -e POSTGRES_PASSWORD $env:LAB_POSTGRES
if($LASTEXITCODE){throw 'restore DB'}
try {
 Start-Sleep 5
 docker run --rm --pull=never --network $net2 -v "${project}_fixture:/labsecrets:ro" -v "${env:LAB_SCRIPT}:/lab.cjs:ro" -e SYNTHETIC_CLOSE=isolated -e POSTGRES_PASSWORD lumaescommercial:3c-close-01 node /lab.cjs restore
 if($LASTEXITCODE){throw 'rehydrate'}
} finally { docker stop "$net2-pg"; $env:POSTGRES_PASSWORD=$null }
Control EgressDown
if($LASTEXITCODE -or (docker @co ps -q egress)){throw 'stop'}
"SAFE_STOP_OK"

Incidents
} finally {
 docker @co stop
 $env:PG_PASS=$null
}
