$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
. ./scripts/frontend-testing.ps1 status -Regression -Audit -AuditBlock 139 -Pieces
if($project -ne 'lumaaudit139'){throw 'scope'}
$vol='lumaaudit139_fixture'
if((docker volume ls -q) -contains $vol){throw 'existing'}
docker volume create --label com.docker.compose.project=lumaaudit139 $vol
docker run --rm --network none --user 0 -v "${vol}:/fixture" $image node -e 'const f=require("fs");f.writeFileSync("/fixture/test-key",require("crypto").randomBytes(32),{flag:"wx",mode:0o400});f.chownSync("/fixture/test-key",1000,1000)'
Assert-Command
$fixture="$base/fixture.cjs"
[IO.File]::WriteAllText($fixture,[IO.File]::ReadAllText("$root/scripts/frontend-data.cjs").Replace("['k1',randomBytes(32)]","['k1',fs.readFileSync('/fixture/test-key')]"))
docker run --rm --network none --user 0 -v lumaaudit139_engraving:/run/engraving -v "${base}:/output" $image node scripts/f12-custody.cjs init
Assert-Command
Invoke-FrontendCompose run --rm -T --no-deps -e F126=private -v "${vol}:/fixture:ro" -v "${base}:/output" -v "${fixture}:/workspace/scripts/frontend-data.cjs:ro" api node scripts/frontend-data.cjs f12

