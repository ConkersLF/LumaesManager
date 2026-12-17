$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
Set-Location (Split-Path $PSScriptRoot)
$pg='lumaaudit138-postgres-1'
if((docker inspect --format '{{index .Config.Labels "com.docker.compose.project"}}' $pg) -ne 'lumaaudit138'){throw 'scope'}
function Get-RowManifest {
$sql="select format('select %L,count(*),md5(coalesce(string_agg(row_to_json(t)::text,'''' order by row_to_json(t)::text),'''')) from %I t;',tablename,tablename) from pg_tables where schemaname='public' and tablename not like 'Operational%' order by tablename`n\gexec"
$sql|docker exec -i $pg psql -XAtq -U postgres -v ON_ERROR_STOP=1 -d lumaes_test
}
$pre=@(Get-RowManifest)
if($pre.Count -ne 49 -or !($pre -match '^BuyerReply\|[1-9]') -or !($pre -match '^PieceRevision\|[1-9]')){throw 'Missing F12'}
foreach($db in 'lumaes_fresh','lumaes_test'){
@('SET ROLE lumaes_migrate;', (Get-Content packages/database/extensions/f131.sql -Raw))|docker exec -i $pg psql -XAtq -U postgres -d $db -v ON_ERROR_STOP=1
@"
SELECT count(*) FROM "OperationalGrant";
SELECT count(*),count(*) filter(where contype='f'),count(*) filter(where not convalidated) FROM pg_constraint WHERE conrelid in (select oid from pg_class where relname like 'Operational%');
SELECT count(*),count(*) filter(where not indisvalid) FROM pg_index WHERE indrelid in (select oid from pg_class where relname like 'Operational%');
SELECT has_table_privilege('lumaes_app','"OperationalAudit"','DELETE'),has_table_privilege('lumaes_app','"OperationalAudit"','UPDATE'),has_column_privilege('lumaes_app','"OperationalGrant"','capability','UPDATE');
"@|docker exec -i $pg psql -XAtq -U postgres -d $db -v ON_ERROR_STOP=1
}
if(Compare-Object $pre @(Get-RowManifest)){throw 'Old rows changed'}
'49 tables identical'

