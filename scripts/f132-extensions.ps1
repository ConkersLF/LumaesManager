param([ValidateSet('lumaes_fresh','lumaes_test')]$Database='lumaes_test',[switch]$Probe)
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$pg='lumaaudit139-postgres-1'
if((docker inspect --format '{{index .Config.Labels "com.docker.compose.project"}}' $pg) -ne 'lumaaudit139'){throw 'target'}
$dir='packages/database/extensions'
$a=[IO.File]::ReadAllText("$PWD/$dir/f131.sql").Replace("`r`n","`n").Trim()
$b=[IO.File]::ReadAllText("$PWD/$dir/f132.sql").Replace("`r`n","`n").Trim()
function Get-Digest($s){[Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($s))).ToLowerInvariant()}
$ha=Get-Digest $a
$hb=Get-Digest $b
if($ha -ne 'f52a11b0997408a1aa0444b8232bc04e187288440b678e29956e2e3849f199e8' -or $hb -ne '51d6e67b22bda9eb0f44e1fe3e11feb51bd6541158b7f8b78b8f0218bf84c7ed'){throw 'Extension checksum'}
$baseline=$a.Replace('BEGIN;','').Replace('COMMIT;','')
$signature=@"
CREATE FUNCTION pg_temp.shape(ns text) RETURNS text LANGUAGE sql AS `$fn`$
 SELECT md5(string_agg(part,chr(10) ORDER BY part)) FROM (
 SELECT c.relname||':'||a.attname||':'||a.attnum||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull||':'||
 a.attidentity::text||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),'')||':'||coalesce(a.attacl::text,'')||':'||coalesce(c.relacl::text,'')||':'||c.relowner::regrole::text AS part
 FROM pg_class c JOIN pg_namespace s ON s.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid
 LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum
 WHERE s.nspname=ns AND c.relname IN ('OperationalGrant','OperationalPrincipal','OperationalAudit','OperationalReservation','SalesPermission','SalesReceipt','OperationalExtension') AND a.attnum>0 AND NOT a.attisdropped
 UNION ALL SELECT c.relname||':'||k.conname||':'||k.convalidated||':'||replace(pg_get_constraintdef(k.oid),ns||'.','')
 FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace s ON s.oid=c.relnamespace WHERE s.nspname=ns AND c.relname IN ('OperationalGrant','OperationalPrincipal','OperationalAudit','OperationalReservation','SalesPermission','SalesReceipt','OperationalExtension')
 UNION ALL SELECT replace(pg_get_indexdef(i.indexrelid),ns||'.','')||i.indisvalid::text FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid JOIN pg_namespace s ON s.oid=c.relnamespace WHERE s.nspname=ns AND c.relname IN ('OperationalGrant','OperationalPrincipal','OperationalAudit','OperationalReservation','SalesPermission','SalesReceipt','OperationalExtension')
 ) q
`$fn`$;
"@
$probeSQL=if($Probe){'ALTER TABLE public."SalesPermission" ADD COLUMN unexpected boolean;'}else{''}
$sql=@"
BEGIN;

SELECT pg_advisory_xact_lock(132,0);
$signature
SELECT pg_temp.shape('public') IS NULL AS empty, to_regclass('public."OperationalExtension"') IS NOT NULL AS registered \gset
SAVEPOINT reference;
CREATE SCHEMA reference132 AUTHORIZATION lumaes_migrate;
SET LOCAL ROLE lumaes_migrate;
$($baseline.Replace('search_path = public','search_path = reference132,public'))
SET search_path=public;
SELECT pg_temp.shape('reference132') AS first \gset
SET search_path=reference132,public;
$b
SET search_path=public;
SELECT pg_temp.shape('reference132') AS second \gset
ROLLBACK TO reference;
SET LOCAL ROLE lumaes_migrate;
\if :empty
$baseline
\endif
\if :registered
SELECT 1/(count(*)=2 AND bool_and((version=131 AND checksum='$ha') OR (version=132 AND checksum='$hb')))::int FROM "OperationalExtension";
\else
SELECT 1/(pg_temp.shape('public')=:'first')::int;
$b
INSERT INTO "OperationalExtension"(version,checksum) VALUES (131,'$ha'),(132,'$hb');
\endif
$probeSQL
SELECT 1/(pg_temp.shape('public')=:'second')::int;
SELECT count(*) FROM "OperationalGrant" WHERE revoked IS NULL;
COMMIT;
"@
$sql|docker exec -i $pg psql -XAtq -U postgres -d $Database -v ON_ERROR_STOP=1
if($LASTEXITCODE){throw 'Extension rejected'}

