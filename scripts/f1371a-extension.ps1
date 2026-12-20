param(
  [ValidateSet('lumaes_test','lumaes_fresh')][string]$Database = 'lumaes_test',
  [ValidateRange(119,239)][int]$AuditBlock = 155,
  [string]$ProjectName = ''
)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)

$project = if ($ProjectName) { $ProjectName } else { "lumaaudit$AuditBlock" }
$pg = "$project-postgres-1"
$pgLabels = docker inspect --format '{{json .Config.Labels}}' $pg | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or $pgLabels.'com.docker.compose.project' -cne $project) {
  throw "Proyecto Postgres no coincide con $project"
}

$sql = [IO.File]::ReadAllText("$PWD/packages/database/extensions/f1371a.sql").Replace("`r`n", "`n")
$sql | docker exec -i $pg psql -XAtq -U postgres -d $Database -v ON_ERROR_STOP=1
if ($LASTEXITCODE -ne 0) {
  throw 'Fallo al aplicar extension SQL F13.7.1A'
}

# Verify read-only role separation and absence of UPDATE/DELETE privileges on ApiUsageAudit.
$verifySql = @"
SELECT
  has_table_privilege('lumaes_audit_ro', 'public."ApiUsageAudit"', 'SELECT') AS ro_select,
  has_table_privilege('lumaes_audit_ro', 'public."ApiUsageAudit"', 'INSERT') AS ro_insert,
  has_table_privilege('lumaes_audit_ro', 'public."ApiUsageAudit"', 'UPDATE') AS ro_update,
  has_table_privilege('lumaes_audit_ro', 'public."ApiUsageAudit"', 'DELETE') AS ro_delete,
  has_table_privilege('lumaes_app', 'public."ApiUsageAudit"', 'UPDATE') AS app_update,
  has_table_privilege('lumaes_app', 'public."ApiUsageAudit"', 'DELETE') AS app_delete;
"@
$out = $verifySql | docker exec -i $pg psql -XAt -F ',' -U postgres -d $Database -v ON_ERROR_STOP=1
if ($LASTEXITCODE -ne 0 -or $out.Trim() -ne 't,f,f,f,f,f') {
  throw "Verificacion de privilegios SQL invalida: $out"
}
Write-Output "F1371A_EXTENSION_OK project=$project db=$Database privileges=$($out.Trim())"
