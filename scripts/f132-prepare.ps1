# PowerShell 7, for the isolated audit composition only. Never imports an owner's configuration.
param([Parameter(Mandatory)][ValidateSet('Legacy','Verify','Upgrade')]$Phase132)
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
. ./scripts/frontend-testing.ps1 status -Regression -Audit -AuditBlock 139 -Pieces
if($project -ne 'lumaaudit139'){throw 'audit only'}
$pg='lumaaudit139-postgres-1'
if((docker inspect --format '{{index .Config.Labels "com.docker.compose.project"}}' $pg) -ne $project){throw 'scope'}
function Read-AuditSQL([string]$query){
 $rows=@($query|docker exec -i $pg psql -XAtq -U postgres -d lumaes_test -v ON_ERROR_STOP=1)
 if($LASTEXITCODE){throw 'SQL'}
 $rows
}
function Read-Manifest {
 Read-AuditSQL "select format('select %L,count(*),md5(coalesce(string_agg(row_to_json(t)::text,'''' order by row_to_json(t)::text),'''')) from %I t;',tablename,tablename) from pg_tables where schemaname='public' and tablename NOT IN ('SalesPermission','SalesReceipt','OperationalExtension') order by tablename`n\gexec"
}
function Invoke-GuardedScript([string]$fileName,[string[]]$options132){
 pwsh -NoProfile -File $fileName @options132
 if($LASTEXITCODE){throw 'Audit step failed'}
}
if($Phase132 -eq 'Legacy'){
 if((Read-AuditSQL "select count(*) from pg_tables where schemaname='public' and tablename like 'Operational%'") -ne '0'){throw 'Requires unextended F12'}
 if((Read-AuditSQL 'SELECT count(*) FROM "BuyerReply"') -eq '0'){throw 'Missing F12 sample'}
 $old=[IO.File]::ReadAllText("$root/scripts/f131-extension.ps1").Replace('138','139').Replace('Set-Location (Split-Path $PSScriptRoot)','Set-Location (Split-Path (Split-Path $PSScriptRoot))').Replace("foreach(`$db in 'lumaes_fresh','lumaes_test')","foreach(`$db in 'lumaes_test')")
 [IO.File]::WriteAllText("$base/legacy.ps1",$old)
 Invoke-GuardedScript "$base/legacy.ps1" @()
 return
}
if($Phase132 -eq 'Verify'){
 if((Read-AuditSQL 'SELECT count(*) FROM "OperationalPrincipal"') -ne '0'){throw 'Requires unused authority'}
 $proof=[IO.File]::ReadAllText("$root/scripts/f131-proof.cjs").Replace('lumaaudit138','lumaaudit139')
 $script=[IO.File]::ReadAllText("$root/scripts/f131-proof.ps1").Replace('138','139').Replace('Set-Location (Split-Path $PSScriptRoot)','Set-Location (Split-Path (Split-Path $PSScriptRoot))').Replace('${root}/scripts/f131-proof.cjs','${PSScriptRoot}/proof139.cjs')
 [IO.File]::WriteAllText("$base/proof139.cjs",$proof)
 [IO.File]::WriteAllText("$base/verify139.ps1",$script)
 Invoke-GuardedScript "$base/verify139.ps1" @('-Setup')
 return
}
$initial=@(Read-Manifest)
if($initial.Count -ne 53 -or (Read-AuditSQL 'SELECT count(*) FROM "OperationalGrant" WHERE revoked IS NULL') -ne '0'){throw 'Requires closed F13.1'}
Invoke-GuardedScript scripts/f132-extensions.ps1 @('-Database','lumaes_fresh')
Invoke-GuardedScript scripts/f132-extensions.ps1 @()
Invoke-GuardedScript scripts/f132-extensions.ps1 @()
if(Compare-Object $initial @(Read-Manifest)){throw 'Unexpected data changes'}
'53 original relations unchanged'

