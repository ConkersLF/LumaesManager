param([ValidateSet('menu','verify','start','update','status','stop','f12start','f12check','f12stop','f12update')]$Mode='menu')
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
  Write-Host "PowerShell $($PSVersionTable.PSVersion) | Chrome en perfil aislado"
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
   'browser' {'Comprueba Google Chrome y el puerto 3447.'}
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
  if($Open){Invoke-Step browser 'Abrir Chrome con certificado específico del entorno'}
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
function Invoke-PiecesLocal([string]$operation){
 $project='lumaf12local'
 $base=Join-Path (Get-Location) ".local/$project"
 $edge="$project-edge"
 $address='https://127.0.0.1:3450/login'
 $argsF12=@{Regression=$true;Audit=$true;AuditBlock=134;Pieces=$true;InteractiveF12=$true}
 $fresh=!(Test-Path $base)
 if($fresh -and $operation -ne 'start'){throw 'Primero inicia Personalizaciones F12 con la opción 9.'}
 $lock=[Threading.Mutex]::new($false,'Local\LumaesF12Local')
 if(!$lock.WaitOne(0)){throw 'Ya hay una operación F12 en curso.'}
 try{
 if($fresh){
  if(docker image ls -q lumaf12local:test){throw 'Hay una instalación anterior. Verifica su configuración.'}
  & $tasks init @argsF12
 }
 . $tasks status @argsF12
 if($project -ne 'lumaf12local' -or $image -ne 'lumaf12local:test'){throw 'Ámbito incorrecto'}
 function Stop-PiecesEdge {
  if(docker ps -q --filter "name=^/$edge$" --filter label=lumaes.frontend=f12){
   docker stop $edge|Out-Null
   Assert-Command
  }
 }
 function Test-PiecesLogin {
  if((docker port $edge 3447/tcp 2>$null) -ne '127.0.0.1:3450'){return $false}
  docker exec $edge cat /dev/shm/cert | node scripts/local-https.cjs f12
  return ($LASTEXITCODE -eq 0)
 }
 function Start-PiecesEdge {
  if(!(docker ps -q --filter "name=^/$edge$" --filter label=lumaes.frontend=f12)){
   if(Get-NetTCPConnection -LocalPort 3450 -State Listen -ErrorAction SilentlyContinue){throw 'Puerto 3450 ocupado. No se ha publicado F12.'}
   if(!(docker network ls -q --filter name=^lumaf12local_edge$)){
    docker network create --subnet 10.247.134.192/26 --label lumaes.frontend=f12 lumaf12local_edge|Out-Null
    Assert-Command
   }
   if((docker network inspect lumaf12local_edge --format '{{index .Labels "lumaes.frontend"}}') -ne 'f12'){throw 'Red ajena'}
   docker run -d --rm --name $edge --label lumaes.frontend=f12 --network lumaf12local_edge --network lumaf12local_private -p 127.0.0.1:3450:3447 -e APP_ENV=testing -e ML_MODE=disabled -e F12_PORT=3450 $image node scripts/frontend-edge.cjs|Out-Null
   Assert-Command
   Start-Sleep 3
  }
  if(!(Test-PiecesLogin)){Stop-PiecesEdge;throw 'No se verificó HTTPS. Reintenta con 9.'}
  Write-Host "F12 sintético | testing | Comercio deshabilitado | $address"
  Write-Host 'Cuenta de prueba en .local\lumaf12local\admin.private.json (abrir localmente con Bloc de notas).'
 }
 if($operation -eq 'stop'){Stop-PiecesEdge;Invoke-FrontendCompose stop;return}
 if($operation -eq 'status'){Write-Host "F12 | $address | HTTPS comprobado: $(Test-PiecesLogin)";return}
 if($operation -eq 'logs'){
  Invoke-FrontendCompose logs --no-color --tail 100 --timestamps api web worker postgres redis wiremock oauthfake 2>&1|ForEach-Object {
   if("$_" -match '^([\w-]+)\s+\|\s+(\S+)\s+(.*)$'){
    $service=$Matches[1];$at=$Matches[2];$msg=$Matches[3]
    $kind=if($msg -match 'fatal|error|exception|unavailable|failed'){'Error'}elseif($msg -match 'warn'){'Aviso'}else{'Actividad'}
    Write-Host "$service $at $kind"
   }
  };return
 }
 if($operation -eq 'restore'){
  Write-Host 'Solo lumaf12local. La nueva generación sustituye la vista de instrucciones, aprobaciones y trabajos locales. Se respalda la base y se conserva la custodia.'
  if((Read-Host 'Escribe RESTAURAR F12 para continuar') -cne 'RESTAURAR F12'){Write-Host 'Cancelado';return}
 }
 if(!$fresh){
  foreach($v in 'testpg','testredis','engraving'){
   if((docker volume inspect --format '{{index .Labels "com.docker.compose.project"}}' "lumaf12local_$v" 2>$null) -ne $project){throw "Falta volumen $v. Recupera la instalación original. No se generarán claves."}
  }
  foreach($fileName in 'custody.check','admin.private.json','state/binding','profile'){
   if(!(Test-Path "$base/$fileName")){throw "Falta $fileName. Instalación incompleta. No se restauró el perfil."}
  }
  if((Get-Content "$base/profile" -Raw).Trim() -ne 'f12'){throw 'Perfil ajeno'}
 }
 if($fresh -or $operation -eq 'update'){& $tasks compile @argsF12}
 if(!$fresh){
  docker run --rm --network none --user 1000 -v lumaf12local_engraving:/run/engraving:ro -v "${base}/custody.check:/expected:ro" $image node scripts/f12-custody.cjs verify
  if($LASTEXITCODE){throw 'Custodia ausente o alterada. Recupera el volumen original antes de continuar.'}
 }
 if($operation -eq 'open'){
  if(!(Test-PiecesLogin)){throw 'Usa 9 para iniciar o renovar HTTPS.'}
  $pin=docker exec $edge cat /dev/shm/pin
  if($pin -notmatch '^[a-zA-Z0-9+/]{43}=$'){throw 'Certificado local inválido'}
  $exe=@(${env:ProgramFiles(x86)},$env:ProgramFiles,$env:LOCALAPPDATA)|ForEach-Object {Join-Path $_ 'Google/Chrome/Application/chrome.exe'}|Where-Object {Test-Path $_}|Select-Object -First 1
  if(!$exe){throw 'Se requiere Google Chrome'}
  Start-Process -FilePath $exe -ArgumentList @("--user-data-dir=`"$base/browser-$([guid]::NewGuid())`"","--ignore-certificate-errors-spki-list=$pin",'--disable-background-networking','--no-first-run','--no-default-browser-check',$address)
  return
 }
 if($operation -in 'restore','update'){
  Stop-PiecesEdge
  Invoke-FrontendCompose stop web worker api
  & $tasks database @argsF12
  $id=[guid]::NewGuid().ToString('N')
  $dump="/tmp/$id.dump"
  docker exec lumaf12local-postgres-1 pg_dump -U postgres -Fc -f $dump lumaes_test
  Assert-Command
  docker exec lumaf12local-postgres-1 pg_restore -l $dump|Out-Null
  Assert-Command
  docker cp "lumaf12local-postgres-1:$dump" "$base/$id.dump"
  Assert-Command
  Copy-Item "$base/custody.check" "$base/$id.check"
  Write-Host "Respaldo privado $id.dump. Conservar el volumen engraving original."
 }
 if($operation -ne 'check'){
  if($operation -eq 'start'){Stop-PiecesEdge}
  & $tasks database @argsF12
  if($fresh -or $operation -eq 'update'){& $tasks migrations @argsF12}
  & $tasks services @argsF12
  if($fresh){
   Invoke-FrontendCompose run --rm -T --no-deps api pnpm --filter @lumaes/database seed
   docker run --rm --network none --user 0 -v lumaf12local_engraving:/run/engraving -v "${base}:/output" $image node scripts/f12-custody.cjs init
   Assert-Command
  }
  if($fresh -or $operation -eq 'restore'){
   $restoreArgs=if($fresh){@()}else{@('-e','F12_RESTORE=explicit')}
   Invoke-FrontendCompose run --rm -T --no-deps -e F126=private @restoreArgs -v "${base}:/output" api node scripts/frontend-data.cjs f12
  }
 }
 $count=docker exec lumaf12local-postgres-1 psql -U postgres -d lumaes_test -Atqc 'select count(*) from _prisma_migrations where finished_at is not null and rolled_back_at is null'
 if($LASTEXITCODE -or $count -ne '18'){throw 'Comprueba las 18 migraciones con Actualizar F12.'}
 Invoke-FrontendCompose run --rm -T --no-deps -v "${base}/admin.private.json:/account:ro" api node scripts/f12-read.cjs
 Start-PiecesEdge
 }finally{$lock.ReleaseMutex();$lock.Dispose()}
}


function Show-TestAccount([ValidateSet('lumaf12local','lumaui102')]$ProjectName) {
 $isPieces=$ProjectName -eq 'lumaf12local'
 $title=if($isPieces){'Personalizaciones F12 | 3450 | opción 10'}else{'Habitual | 3447 | opción 3'}
 $path=Join-Path $PSScriptRoot "../.local/$ProjectName/admin.private.json"
 if(!(Test-Path -LiteralPath $path)){throw 'Primero inicia el perfil de prueba seleccionado.'}
 try{$account=Get-Content -Raw -LiteralPath $path|ConvertFrom-Json}catch{throw 'No se pudo leer la cuenta local.'}
 if(!$account.login -or !$account.password){throw 'Cuenta de prueba incompleta.'}
 Add-Type -AssemblyName System.Windows.Forms
 $form=[Windows.Forms.Form]::new()
 try{
  $form.Text="Lumaes | $title"
  $form.StartPosition='CenterScreen'
  $form.ClientSize=[Drawing.Size]::new(540,190)
  $form.FormBorderStyle='FixedDialog'
  $form.MaximizeBox=$false
  $form.Font=[Drawing.Font]::new('Segoe UI',10)
  $y=18
  foreach($key in 'login','password'){
   $label=[Windows.Forms.Label]::new()
   $label.Text=if($key -eq 'login'){'Usuario'}else{'Contraseña'}
   $label.SetBounds(14,$y,95,28)
   $form.Controls.Add($label)
   $field=[Windows.Forms.TextBox]::new()
   $field.ReadOnly=$true
   $field.UseSystemPasswordChar=$key -eq 'password'
   if($key -eq 'password'){$passwordBox=$field}
   $field.Text=$account.$key
   $field.SetBounds(112,$y,410,30)
   $form.Controls.Add($field)
   $y+=44
  }
  $toggle=[Windows.Forms.CheckBox]::new()
  $toggle.Text='Mostrar contraseña para copiarla'
  $toggle.SetBounds(112,100,405,32)
  # Keep UI events inside WinForms, independent of the console pipeline.
  if(!('LumaesPasswordToggle' -as [type])){
   $refs=@([Windows.Forms.Form].Assembly.Location,[ComponentModel.Component].Assembly.Location,[ComponentModel.ISynchronizeInvoke].Assembly.Location)
   Add-Type -ReferencedAssemblies ($refs | Select-Object -Unique) -TypeDefinition @"
using System.Windows.Forms;
public static class LumaesPasswordToggle {
 public static void Bind(CheckBox toggle, TextBox password) {
  toggle.CheckedChanged += (sender, args) => {
   password.UseSystemPasswordChar = !toggle.Checked;
  };
 }
}
"@
  }
  [LumaesPasswordToggle]::Bind($toggle,$passwordBox)
  $form.Controls.Add($toggle)
  $note=[Windows.Forms.Label]::new()
  $note.Text='Selecciona cada campo y usa Ctrl+A, Ctrl+C. Pega en Chrome con Ctrl+V.'
  $note.SetBounds(14,140,515,48)
  $form.Controls.Add($note)
  [void]$form.ShowDialog()
 }finally{$form.Dispose()}
}

function Invoke-Choice($Choice){
 if($Choice -eq '17'){Show-TestAccount lumaf12local;return}
 if($Choice -eq '18'){Show-TestAccount lumaui102;return}
 Test-Engine
 switch($Choice){
  '1' {Start-Local -Open}
  '2' {Start-Local -Update -Open}
  '3' {
   if(!(Test-Ready (Get-LocalServices)) -or !(Test-Login)){throw 'Sin acceso verificado. Usa 1 para iniciar o reparar la entrada.'}
   Invoke-Step browser 'Abrir Chrome aislado'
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
  '9' {Invoke-PiecesLocal start}
  '10' {Invoke-PiecesLocal open}
  '11' {Invoke-PiecesLocal update}
  '12' {Invoke-PiecesLocal restore}
  '13' {Invoke-PiecesLocal status}
  '14' {Invoke-PiecesLocal logs}
  '15' {Invoke-PiecesLocal check}
  '16' {Invoke-PiecesLocal stop}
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
   'f12start' {Invoke-Choice 9}
   'f12check' {Invoke-Choice 15}
   'f12stop' {Invoke-Choice 16}
   'f12update' {Invoke-Choice 11}
  }
  exit 0
 }catch{Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red;exit 1}
}
while($true){
 try{Show-State}catch{Write-Host $_.Exception.Message -ForegroundColor Yellow}
 Write-Host @"
 -----------------------------------------------------------
   1   Iniciar aplicación
   2   Actualizar aplicación y abrir Chrome
   3   Abrir aplicación en Chrome
   4   Cargar datos de prueba
   5   Consultar estado de servicios
   6   Consultar registros y errores
   7   Ejecutar validación completa
   8   Detener aplicación
 -----------------------------------------------------------
   Personalizaciones F12 | lumaf12local | testing sintético
   https://127.0.0.1:3450/login | Comercio deshabilitado
   9   Iniciar F12 y preparar los datos solo la primera vez
  10   Abrir F12 en Chrome
  11   Actualizar F12 conservando datos
  12   Restaurar perfil sintético F12 con confirmación
  13   Estado de servicios F12
  14   Registros saneados F12
  15   Validar acceso, custodia y datos F12
  16   Detener F12 conservando datos
  17   Ver usuario y contraseña F12 (3450)
  18   Ver usuario y contraseña del entorno habitual (3447)
   0   Salir sin detener los servicios
 -----------------------------------------------------------
"@
 $choice=Read-Host 'Opción'
 if(!$choice -or $choice -eq '0'){break}
 try{Invoke-Choice $choice}catch{Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red}
 [void](Read-Host 'Pulsa Entrar para regresar al menú')
}
