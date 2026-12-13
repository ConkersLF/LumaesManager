param([ValidateSet('menu','verify','start','update','status','stop')]$Mode='menu')
# Windows PowerShell is used only to locate and launch a trusted PowerShell 7.
if($PSVersionTable.PSVersion.Major -lt 7){
 $paths=@("$env:ProgramFiles\PowerShell\7\pwsh.exe")
 $paths+=@(Get-Command pwsh.exe -CommandType Application -ErrorAction SilentlyContinue|Select-Object -ExpandProperty Source)
 $paths+=@(Get-AppxPackage '*CodexPrimaryRuntime*' -ErrorAction SilentlyContinue|Sort-Object Version -Descending|ForEach-Object {Join-Path $_.InstallLocation 'dependencies\native\powershell\pwsh.exe'})
 foreach($p in ($paths|Select-Object -Unique)){
   if((Test-Path -LiteralPath $p) -and ((& $p -NoProfile -Command '$PSVersionTable.PSVersion.Major' 2>$null) -ge 7)){
     & $p -NoLogo -NoProfile -File $PSCommandPath -Mode $Mode
     exit $LASTEXITCODE
   }
 }
 Write-Host 'Se necesita PowerShell 7. Instala Microsoft PowerShell 7 desde Microsoft Store y vuelve a abrir el BAT.'
 exit 1
}
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$false
Set-Location (Split-Path $PSScriptRoot)
$ui='.local/lumaui102'
$address='https://127.0.0.1:3447/login'
$tasks='./scripts/frontend-testing.ps1'
$services='postgres','redis','wiremock','api','worker','web','oauthfake'
function Test-Engine {
 if(!(Get-Command docker.exe -ErrorAction SilentlyContinue)){throw 'No se encuentra Docker Desktop.'}
 $engine=docker info --format '{{.OSType}}' 2>$null
 if($LASTEXITCODE -or $engine -ne 'linux'){throw 'Inicia Docker Desktop en modo Linux y espera a que termine de arrancar.'}
 docker compose version --short *> $null
 if($LASTEXITCODE){throw 'Docker Compose no disponible. Revisa Docker Desktop.'}
}
function Get-LocalServices([string]$project='lumaui102'){
 $lines=docker ps -a --filter "label=com.docker.compose.project=$project" --format '{{.Label "com.docker.compose.service"}}|{{.Status}}' 2>$null
 if($LASTEXITCODE){throw 'No se pudo consultar Docker.'}
 $map=@{}
 foreach($line in $lines){$name,$status=$line.Split('|');$map[$name]=$status}
 return $map
}
function Test-Ready($map){
 foreach($name in $services){
  if($map[$name] -notmatch '^Up ' -or ($name -ne 'oauthfake' -and $map[$name] -notmatch '\(healthy\)')){return $false}
 }
 return $true
}
function Test-EdgeContainer {
 $id=docker ps -q --filter name=^/lumaui102-edge$ --filter label=lumaes.frontend=private 2>$null
 return [bool]$id
}
function Test-Login {
 if(!(Test-EdgeContainer) -or !(Get-Command node.exe -ErrorAction SilentlyContinue)){return $false}
 $cert=docker exec lumaui102-edge cat /dev/shm/cert 2>$null
 if($LASTEXITCODE){return $false}
 $cert|node.exe scripts/local-https.cjs *> $null
 return ($LASTEXITCODE -eq 0)
}
function Show-State([switch]$Full){
 Write-Host "`nLUMAES MANAGER   |   testing privado   |   lumaui102" -ForegroundColor Cyan
 Write-Host "Mercado Libre real y automatizaciones deshabilitados en este perfil."
 Write-Host $address
 Test-Engine
 $map=Get-LocalServices
 $ok=Test-Ready $map
 $https=Test-Login
 Write-Host "Docker y Compose disponibles | Servicios comprobados: $ok | Login HTTPS: $https"
 if($Full){
  foreach($s in $services){Write-Host ('{0,-14} {1}' -f $s,$(if($map[$s]){$map[$s]}else{'Sin contenedor'}))}
  Write-Host 'Perfil:' (Get-Profile $ui)
  Write-Host "PowerShell $($PSVersionTable.PSVersion) | Edge en perfil aislado"
 }
}
function Get-Profile($folder){
 if(Test-Path "$folder/profile"){
   $value=(Get-Content "$folder/profile" -Raw).Trim()
   if($value -in 'normal','exceptions','empty'){return $value}
 }
 return 'sin confirmar'
}
function Invoke-Step($Action,$Label,[switch]$Reg,[string]$Data='normal'){
 Write-Host "  ... $Label"
 $out=[System.Collections.Generic.List[string]]::new()
 try{
  & $tasks -Action $Action -Regression:$Reg -Data $Data *>&1|ForEach-Object {$out.Add([string]$_)}
 }catch{
  $hint=switch($Action){
   'seed' {'Revisa el administrador ficticio, la vigencia, el corte y el perfil.'}
   'check' {'Comprueba login, perfil elegido, API y datos BFF.'}
   'migrations' {'Comprobar lumaes_test y migraciones de Prisma. No se borraron datos.'}
   'database' {'Revisa PostgreSQL, Redis y WireMock en la opción 5.'}
   'services' {'Revisa API, worker, web y OAuth con 5 y 6.'}
   'browser' {'Comprueba Microsoft Edge y el puerto 3447.'}
   'edge' {'Comprueba red, puerto 3447 y certificado de entrada.'}
   default {'Revisa configuración privada, Docker y registros con 5 y 6.'}
  }
  if($Action -eq 'suite'){
   foreach($record in $out){if($record -match '(\d+) failed'){Write-Host "Fallos detectados: $($Matches[1])";break}}
  }
  if($Action -eq 'check'){Write-Host 'Si caducó el perfil de regresión, consulta la guía antes de repetir la prueba.'}
  $codes=@([regex]::Matches(($out -join ' '),'\b(?:P\d{4}|TS\d{4,5}|ECONNREFUSED|ETIMEDOUT|EADDRINUSE|ENOSPC|ENOMEM)\b').Value|Sort-Object -Unique)
  throw "$Label falló. $hint $codes"
 }
 if($Action -eq 'recent'){
  Write-Host "Líneas revisadas: $($out.Count)"
  foreach($line in $out){
   if($line -match '^(?:lumaui102-)?(postgres|redis|web|api|worker|oauthfake|wiremock)-\d+\s*\|\s*(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d).*?\b(error|fatal|warn|warning|failed|timeout|denied|ready|started|listening|503|401|403|500)\b'){
     Write-Host "$($Matches[2])  $($Matches[1])  $($Matches[3])"
   }
  }
  Write-Host 'Solo fecha UTC, servicio y categoría reconocida de las últimas 80 líneas por servicio.'
 }
 if($Action -eq 'suite'){
  $summary=[regex]::Match((($out -join ' ') -replace '\x1b\[[0-9;]*m',''),'Tests\s+(\d+) passed\s+\((\d+)\)')
  if(!$summary.Success -or $summary.Groups[1].Value -ne $summary.Groups[2].Value){throw 'No se confirmó la totalidad de las pruebas.'}
  Write-Host $summary.Value
 }
 if($Action -eq 'scenarios'){
  $passed=@($out|Where-Object {$_ -match '^PASS '}).Count
  Write-Host "Escenarios aprobados: $passed"
  if($passed -ne 79){throw 'Se esperaban 79 escenarios.'}
 }
 Write-Host "  OK  $Label" -ForegroundColor Green
}
function Initialize-Local([switch]$Reg){
 $folder=if($Reg){'.local/lumareg102'}else{$ui}
 if(!(Test-Path $folder)){Invoke-Step init 'Inicializar configuración privada' -Reg:$Reg}
 foreach($item in 'private.env','override.yaml','state/gate'){
  if(!(Test-Path "$folder/$item")){throw "Falta $folder/$item. Recupera la configuración privada original. No reemplaces volúmenes."}
 }
}
function Start-Stack([switch]$Reg){
 Invoke-Step database 'PostgreSQL, Redis y WireMock' -Reg:$Reg
 Invoke-Step migrations 'Migraciones y compatibilidad de lumaes_test' -Reg:$Reg
 $baseDir=if($Reg){'.local/lumareg102'}else{$ui}
 if(!(Test-Path "$baseDir/admin.private.json") -and !(Test-Path "$baseDir/state/binding")){
  if((Read-Host 'Entorno sin inicializar. Escribe SI para crear datos base del Laboratorio en testing') -ne 'SI'){throw 'Inicialización cancelada.'}
  Invoke-Step basefixture 'Inicializar Laboratorio de testing' -Reg:$Reg
 }
 Invoke-Step services 'API, worker, web y proveedor ficticio' -Reg:$Reg
 $project=if($Reg){'lumareg102'}else{'lumaui102'}
 $map=Get-LocalServices $project
 if(!(Test-Ready $map)){throw "Servicios incompletos en $project. Consulta el estado."}
}
function Confirm-Profile($Data,[switch]$Reg){
 $target=if($Reg){'lumareg102'}else{'lumaui102'}
 Write-Host "Se usará el perfil $Data en $target. Puede crear un administrador ficticio y cambiar la generación visible de ventas, avisos y cursores. Las generaciones previas se conservan. El entorno habitual no cambia."
 if((Read-Host 'Escribe SI para continuar') -ne 'SI'){throw 'Carga cancelada.'}
 Invoke-Step seed "Datos de prueba $Data" -Reg:$Reg -Data $Data
}
function Start-Local([switch]$Update,[switch]$Open,[switch]$Loading){
 Initialize-Local
 if(!(Get-Command node.exe -ErrorAction SilentlyContinue)){throw 'Se necesita Node.js en Windows para verificar el certificado HTTPS.'}
 $edge=Test-EdgeContainer
 if(!$edge -and (Get-NetTCPConnection -LocalPort 3447 -State Listen -ErrorAction SilentlyContinue)){throw 'Puerto 3447 ocupado. No se detuvo el proceso ajeno.'}
 if($Update -or !(docker image ls -q lumaui102:test)){
   Invoke-Step compile 'Compilar código actual, incluidos cambios locales'
   $Update=$true
 }
 if($edge -and ($Update -or !(Test-Login))){Invoke-Step closeedge 'Renovar entrada TLS privada'}
 if($Update -or !(Test-Ready (Get-LocalServices))){Start-Stack}
 else{Invoke-Step status 'Reutilizar servicios privados verificados'}
 if(!$Loading -and (!(Test-Path "$ui/admin.private.json") -or !(Test-Path "$ui/state/binding"))){
   Confirm-Profile normal
 }
 Invoke-Step edge 'Entrada TLS local'
 if(!(Test-Login)){throw 'Falló HTTPS o el formulario de acceso. No aceptes excepciones de certificado. Revisa la opción 6.'}
 Write-Host "Login comprobado en $address" -ForegroundColor Green
 if(!$Loading){
  Write-Host 'Credenciales ficticias en .local\lumaui102\admin.private.json. Para renovar datos vencidos usa 4.'
  if($Open){Invoke-Step browser 'Abrir Edge con certificado específico del entorno'}
 }
}
function Invoke-Validation {
 Initialize-Local -Reg
 $reg='.local/lumareg102'
 $profile=Get-Profile $reg
 $wasRunning=@((Get-LocalServices lumareg102).Values|Where-Object {$_ -like 'Up *'}).Count
 if($wasRunning){throw 'lumareg102 está en uso. Espera a que la regresión previa se detenga.'}
 Invoke-Step build 'Build de regresión, Prisma e imagen Chromium' -Reg
 try{
  Start-Stack -Reg
  Invoke-Step types 'Typecheck' -Reg
  Invoke-Step lint 'Lint' -Reg
  $seconds=[int](& $tasks loginwindow -Regression 2>$null)
  if($seconds -gt 0){
   Write-Host "Accesos recientes en regresión. Esperando $seconds segundos para respetar el límite F04."
   Start-Sleep -Seconds $seconds
  }
  Invoke-Step suite 'Vitest y aislamiento' -Reg
  Invoke-Step scenarios 'Laboratorio simulado' -Reg
  if($profile -eq 'sin confirmar' -or !(Test-Path "$reg/admin.private.json")){Confirm-Profile exceptions -Reg;$profile='exceptions'}
  Invoke-Step check 'Chromium, sesión F04, BFF y aislamiento SQL' -Reg -Data $profile
 }finally{Invoke-Step stop 'Detener regresión' -Reg}
 Write-Host 'Validación completa superada en lumareg102.' -ForegroundColor Green
}
function Invoke-Choice($Choice){
 Test-Engine
 switch($Choice){
  '1' {Start-Local -Open}
  '2' {Start-Local -Update -Open}
  '3' {
   if(!(Test-Ready (Get-LocalServices)) -or !(Test-Login)){throw 'Sin acceso verificado. Usa 1 para iniciar o reparar la entrada.'}
   Invoke-Step browser 'Abrir Edge aislado'
  }
  '4' {
   Write-Host '1  Normal    2  Vacío    3  Excepciones    4  Regresar'
   $data=@{'1'='normal';'2'='empty';'3'='exceptions'}[(Read-Host 'Perfil')]
   if(!$data){return}
   Start-Local -Loading
   Confirm-Profile $data
   Write-Host 'Recarga la página para consultar el perfil seleccionado.'
  }
  '5' {Show-State -Full}
  '6' {Invoke-Step recent 'Registros saneados'}
  '7' {Invoke-Validation}
  '8' {
   Invoke-Step stop 'Detener lumaui102 conservando los volúmenes'
   if((Test-EdgeContainer) -or @((Get-LocalServices).Values|Where-Object {$_ -like 'Up *'}).Count){throw 'Hay servicios aún en ejecución.'}
  }
  default {Write-Host 'Elige un número del menú.'}
 }
}
if($Mode -ne 'menu'){
 try{
  Test-Engine
  switch($Mode){
   'start' {Start-Local}
   'update' {Start-Local -Update}
   'verify' {Invoke-Validation}
   'status' {Show-State -Full}
   'stop' {Invoke-Choice 8}
  }
  exit 0
 }catch{Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red;exit 1}
}
while($true){
 try{Show-State}catch{Write-Host $_.Exception.Message -ForegroundColor Yellow}
 Write-Host @"
 -----------------------------------------------------------
   1   Iniciar aplicación
   2   Actualizar aplicación y abrir navegador
   3   Abrir aplicación en el navegador
   4   Cargar datos de prueba
   5   Consultar estado de servicios
   6   Consultar registros y errores
   7   Ejecutar validación completa
   8   Detener aplicación
   0   Salir sin detener los servicios
 -----------------------------------------------------------
"@
 $choice=Read-Host 'Opción'
 if(!$choice -or $choice -eq '0'){break}
 try{Invoke-Choice $choice}catch{Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red}
 [void](Read-Host 'Pulsa Entrar para regresar al menú')
}
