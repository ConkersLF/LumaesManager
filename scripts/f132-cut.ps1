# Run only after the autonomous trial on the isolated block. Requests an explicit administrative revocation.
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
. ./scripts/frontend-testing.ps1 status -Regression -Audit -AuditBlock 139 -Pieces
if($project -ne 'lumaaudit139'){throw 'scope'}
function Invoke-TestAction([string]$which,[string]$detail=''){
 pwsh -NoProfile -File scripts/f132-run.ps1 $which $detail|Out-Null
 if($LASTEXITCODE){throw $which}
}
function Get-ClaimState {
 $q='SELECT EXISTS(SELECT FROM "SalesNotice" n JOIN "OperationalReservation" r ON n.owner=r.job WHERE n.resource=''760010'' AND n.status=''LEASED'' AND r.instance<>r.job)'
 $result=$q|docker exec -i lumaaudit139-postgres-1 psql -XAtq -v ON_ERROR_STOP=1 -U postgres -d lumaes_test
 if($LASTEXITCODE){throw 'db'}
 return $result
}
Invoke-TestAction up
Invoke-TestAction mode hold
$admin='lumaaudit139-cut'
$common=@('--label','com.lumaes.audit=139','-e','APP_ENV=testing','-e','ML_MODE=disabled','--cap-drop=ALL','--security-opt=no-new-privileges')
$svc=@('--network','none','--read-only','-v','lumaaudit139_identity:/identity:ro','-v','lumaaudit139_ipc:/ipc:ro','-v',"${root}/scripts/f132-agent.cjs:/agent.cjs:ro","-v","${root}/scripts/f132-check.cjs:/check.cjs:ro")
try{
 docker run -d --rm @common --name $admin --network lumaaudit139_private -v "${base}/admin.private.json:/account:ro" -v "${root}/scripts/f132-admin.cjs:/admin.cjs:ro" $image node /admin.cjs revoke-held
 Assert-Command
 $end=(Get-Date).AddSeconds(20)
 do{
  docker exec $admin test -f /tmp/ready
  if((Get-Date) -gt $end){throw 'admin not ready'}
 }while($LASTEXITCODE)
 foreach($op in '760010','dispatch'){
  docker run --rm @common @svc $image node /check.cjs $op
  Assert-Command
 }
 $consumer='lumaaudit139-race'
 docker run -d @common @svc --name $consumer $image node /check.cjs consume
 Assert-Command
 while((Get-ClaimState) -ne 't'){if((Get-Date) -gt $end){throw 'claim timed out'}}
 docker exec $admin touch /tmp/commit-cut
 Assert-Command
 docker wait $consumer
 docker logs --tail 3 $consumer
 $sql='select n.status,(select count(*) from "OperationalGrant" where revoked is null),(select count(*) from "SalesReceipt" s where s.phase=''SALES_CONSUME'' and s.notice=n.id) from "SalesNotice" n where n.resource=''760010'''
 $result=$sql|docker exec -i lumaaudit139-postgres-1 psql -XAtq -v ON_ERROR_STOP=1 -U postgres -d lumaes_test
 if($result -ne 'LEASED|0|0'){throw 'Cut not observed inside the read window'}
 'Revocation before effect verified'
}finally{
 if((docker ps -q --filter "name=^/$admin$" --filter 'label=com.lumaes.audit=139')){docker stop $admin}
 Invoke-TestAction mode normal
}
