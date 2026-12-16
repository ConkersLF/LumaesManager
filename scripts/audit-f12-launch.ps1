# Only prepare a disposable clone. Never point this BAT at an existing installation.
param([Parameter(Mandatory)][string]$Destination)
$ErrorActionPreference='Stop'
$src=Split-Path $PSScriptRoot
if(Test-Path -LiteralPath $Destination){throw 'Expected a new folder'}
foreach($kind in 'network','volume','image'){
 if(docker $kind ls -q --filter $(if($kind -eq 'image'){'reference=lumabat136:*'}else{'name=lumabat136'})){throw 'Reserved project already exists'}
 if($LASTEXITCODE){throw 'Docker'}
}
if((docker ps -aq --filter name=lumabat136) -or (Get-NetTCPConnection -LocalPort 3456 -State Listen -ErrorAction SilentlyContinue)){throw 'Reserved resource'}
git clone --no-hardlinks --quiet -- $src $Destination
if($LASTEXITCODE){throw 'Local clone failed'}
$dir=(Resolve-Path $Destination).Path
if((git -C $dir rev-parse HEAD) -ne (git -C $src rev-parse HEAD)){throw 'Unexpected checkout'}
foreach($name in 'lumaes-local.ps1','frontend-testing.ps1','frontend-edge.cjs','local-https.cjs'){
 $path=Join-Path $dir "scripts/$name"
 $s=[IO.File]::ReadAllText($path).Replace('lumaf12local','lumabat136').Replace('LumaesF12Local','LumaesBat136').Replace('3450','3456').Replace('134','136').Replace('__Host-f12local','__Host-audit136').Replace('lumaui102','lumainactive136').Replace('lumareg102','lumanoreg136')
 if($name -eq 'lumaes-local.ps1'){
  $s=$s.Replace('function Invoke-Choice($Choice){','function Invoke-Choice($Choice){
 if("$Choice" -notin "9","10","11","12","13","14","15","16"){throw "Sólo F12 de auditoría"}')
  $s=''+$s.Replace("if(`$Mode -ne 'menu'){","if(`$Mode -notin 'menu','f12start','f12stop','f12update','f12check'){throw 'Audit only'}"+[Environment]::NewLine+"if(`$Mode -ne 'menu'){")
 }
 if($s -match 'lumaf12local|lumaui102|lumareg102|3450|__Host-f12local|\b134\b'){throw 'Unsafe target'}
 [IO.File]::WriteAllText($path,$s,[Text.UTF8Encoding]::new($name.EndsWith('.ps1')))
}
'Disposable BAT ready: lumabat136 / loopback 3456 / block 136'
