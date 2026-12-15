# PowerShell 7. Clean clone by default. Development uses a dedicated audit project.
param([ValidateSet('init','build','compile','database','upgrade','migrations','basefixture','services','seed','test','scenarios','bff','visual','f12','probe','restart','empty','exceptions','status','stop')]$Phase='status',
 [ValidateRange(130,239)][int]$SubnetId=130,[switch]$Development)
$ErrorActionPreference='Stop'
$repo=Split-Path $PSScriptRoot
Set-Location $repo
$name="lumaaudit$SubnetId"
$dir=Join-Path $repo ".local/$name"
if($Phase -eq 'init'){
 if((!$Development -and ((Test-Path "$repo/.local") -or (git status --porcelain))) -or (docker image ls -q "$name*:test")){throw 'Use a clean clone and unused project'}
 if($LASTEXITCODE){throw 'Check Docker'}
}
$task=if($Phase -in 'upgrade','bff','visual','f12','probe','restart','empty','exceptions'){'status'}else{$Phase}
. "$PSScriptRoot/frontend-testing.ps1" $task -Regression -Audit -AuditBlock $SubnetId -Pieces:$Development
if($project -ne $name -or $base -ne $dir){throw 'Project mismatch'}
if($Phase -eq 'build'){
 docker run --rm --network none "${name}-deps:test" pnpm install --offline --frozen-lockfile --strict-peer-dependencies
 Assert-Command
}
if($Phase -eq 'upgrade'){
 $src=Join-Path $repo 'packages/database/prisma/migrations'
 $folders=@(Get-ChildItem $src -Directory|Sort-Object Name)
 if($folders.Count -ne 18){throw 'Expected F12 tree'}
 $previous=@()
 foreach($n in 14,17,18){
  $mount=@()
  if($n -lt 18){
   $target=New-Item -ItemType Directory "$dir/migrations$n"
   foreach($folder in $folders[0..($n-1)]){Copy-Item -LiteralPath $folder.FullName -Destination $target.FullName -Recurse}
   if(Test-Path "$src/migration_lock.toml"){Copy-Item "$src/migration_lock.toml" $target.FullName}
   $mount=@('-v',"${dir}/migrations${n}:/workspace/packages/database/prisma/migrations:ro")
  }
  Invoke-FrontendCompose run --rm -T --no-deps @mount migrate
  if($n -eq 14){Invoke-FrontendCompose run --rm -T --no-deps api pnpm --filter @lumaes/database seed}
  $sql="select format('select %L,count(*),md5(coalesce(string_agg(row_to_json(t)::text,'''' order by row_to_json(t)::text),'''')) from %I t;',tablename,tablename) from pg_tables where schemaname='public' and tablename<>'_prisma_migrations' order by tablename`n\gexec"
  $rows=@($sql|docker exec -i "${name}-postgres-1" psql -XAtq -v ON_ERROR_STOP=1 -U postgres -d lumaes_test)
  Assert-Command
  if(!$rows.Count -or @($previous|Where-Object {$_ -notin $rows}).Count){throw 'Prior data mismatch'}
  $applied=docker exec "${name}-postgres-1" psql -XAtq -U postgres -d lumaes_test -c 'select count(*) from _prisma_migrations where finished_at is not null'
  Assert-Command
  if([int]$applied -ne $n){throw 'Migration mismatch'}
  $populated=@($rows|Where-Object {$_ -notmatch '\|0\|'}).Count
  if(!$populated){throw 'No fixture data'}
  "Migration $n tables=$($rows.Count) populated=$populated preserved=$($previous.Count)"
  $previous=$rows
 }
 docker exec "${name}-postgres-1" psql -XAtq -v ON_ERROR_STOP=1 -U postgres -d lumaes_test -c 'CREATE DATABASE lumaes_fresh OWNER lumaes_migrate'
 Assert-Command
 Invoke-FrontendCompose run --rm -T --no-deps migrate sh -ec 'export DATABASE_URL=$(echo "$DATABASE_URL" | sed s/lumaes_test/lumaes_fresh/); pnpm --filter @lumaes/database exec prisma migrate deploy'
}
if($Phase -eq 'bff'){
 Invoke-FrontendCompose run --rm -T --no-deps -v "${dir}/admin.private.json:/account:ro" -v "${repo}/scripts/f12-bff.cjs:/workspace/scripts/check.cjs:ro" api node scripts/check.cjs
}
if($Phase -eq 'visual'){
 docker run --rm --network "${name}_private" -e APP_ENV=testing -e ML_MODE=disabled -v "${dir}/admin.private.json:/account:ro" -v "${repo}/scripts/f12-visual.cjs:/workspace/audit.cjs:ro" "${name}-browser:test" node audit.cjs
 Assert-Command
}


if($Phase -in 'f12','probe','restart','empty','exceptions'){
 if(!$Development){throw 'Requires isolated development project'}
 if($Phase -in 'empty','exceptions'){
  Invoke-FrontendCompose run --rm -T --no-deps -v "${dir}:/output" -v "${repo}/scripts/frontend-data.cjs:/workspace/scripts/frontend-data.cjs:ro" api node scripts/frontend-data.cjs $Phase
  Invoke-FrontendCompose run --rm -T --no-deps -v "${dir}/admin.private.json:/account:ro" -v "${repo}/scripts/f12-bff.cjs:/workspace/scripts/check.cjs:ro" api node scripts/check.cjs $Phase
 }elseif($Phase -eq 'f12'){
  if((docker volume inspect --format '{{index .Labels "com.docker.compose.project"}}' "${name}_engraving") -ne $name){throw 'Custody volume'}
  docker run --rm --network none --user 0 -v "${name}_engraving:/ring" $image node -e 'const fs=require("node:fs");if(!fs.readdirSync("/ring").length)for(const key of ["integrity","alias","content-v1","active"]){const f="/ring/"+key;fs.writeFileSync(f,key==="active"?"content-v1":require("node:crypto").randomBytes(32),{mode:0o400,flag:"wx"});fs.chownSync(f,1000,1000)}'
  Assert-Command
  Invoke-FrontendCompose run --rm -T --no-deps -e F126=private -v "${dir}:/output" -v "${repo}/scripts/frontend-data.cjs:/workspace/scripts/frontend-data.cjs:ro" -v "${repo}/scripts/f12-data.cjs:/workspace/scripts/f12-data.cjs:ro" api node scripts/frontend-data.cjs f12
 }elseif($Phase -eq 'probe'){
  Invoke-FrontendCompose run --rm -T --no-deps -v "${dir}/admin.private.json:/account:ro" -v "${repo}/scripts/f12-bff.cjs:/workspace/scripts/check.cjs:ro" api node scripts/check.cjs pieces
 }else{
  try{
   Invoke-FrontendCompose stop api
   Invoke-FrontendCompose exec -T web node -e 'const origin="http://web:3000";fetch(origin+"/api/admin/catalog",{method:"POST",headers:{origin,cookie:"lumaes_session="+require("node:crypto").randomBytes(32).toString("base64url"),"content-type":"application/json"},body:JSON.stringify({op:"personalizationBoard"})}).then(r=>{console.log("catalog outage",r.status);if(r.status!==503)process.exit(1)})'
  }finally{Invoke-FrontendCompose up -d --no-build --wait api}
 }
}
