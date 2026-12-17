# Inventario de solo lectura del equipo Windows para F10.2B.2B.
# No modifica configuracion, no abre puertos, no contacta Mercado Libre, no imprime secretos.
# Compatible con Windows PowerShell 5.1 y PowerShell 7.
$ErrorActionPreference = 'Continue'
function Section($t) { Write-Output ''; Write-Output "=== $t ===" }
function Gb($b) { [math]::Round($b / 1GB, 2) }

Section 'SISTEMA'
$cs = Get-CimInstance Win32_ComputerSystem
$os = Get-CimInstance Win32_OperatingSystem
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
"OS: $($os.Caption) $($os.Version) build $($os.BuildNumber) arch=$($os.OSArchitecture)"
"Uptime: $([math]::Round(((Get-Date) - $os.LastBootUpTime).TotalHours,1)) h"
"CPU: $($cpu.Name.Trim()) | nucleos=$($cpu.NumberOfCores) logicos=$($cpu.NumberOfLogicalProcessors) maxMHz=$($cpu.MaxClockSpeed) sockets=$((Get-CimInstance Win32_Processor | Measure-Object).Count)"
"RAM instalada: $(Gb $cs.TotalPhysicalMemory) GB | libre ahora: $([math]::Round($os.FreePhysicalMemory/1MB,2)) GB"
"Dominio/gestionado: PartOfDomain=$($cs.PartOfDomain) Manufacturer=$($cs.Manufacturer) Model=$($cs.Model)"
$cpuLoad = (Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average
"Carga CPU instantanea del host: $cpuLoad %"

Section 'UNIDADES'
Get-Volume | Where-Object { $_.DriveLetter } | ForEach-Object {
  "{0}: {1} | total={2} GB libre={3} GB | fs={4}" -f $_.DriveLetter, $_.FileSystemLabel, (Gb $_.Size), (Gb $_.SizeRemaining), $_.FileSystem
}

Section 'DOCKER DESKTOP / WSL2'
$ErrorActionPreference = 'Continue'
docker version --format 'cliente={{.Client.Version}} servidor={{.Server.Version}} os/arch={{.Server.Os}}/{{.Server.Arch}}' 2>&1
docker info --format 'ServerVersion={{.ServerVersion}} OS="{{.OperatingSystem}}" NCPU={{.NCPU}} MemTotal={{.MemTotal}} RootDir={{.DockerRootDir}} Driver={{.Driver}} Containers={{.Containers}} Running={{.ContainersRunning}} Images={{.Images}}' 2>&1
docker compose version --short 2>&1 | ForEach-Object { "compose=$_" }
$vh = Get-ChildItem "$env:LOCALAPPDATA\Docker" -Recurse -Filter '*.vhdx' -ErrorAction SilentlyContinue
foreach ($v in $vh) { "vhdx: $($v.FullName) -> $(Gb $v.Length) GB" }
$wslcfg = Join-Path $env:USERPROFILE '.wslconfig'
if (Test-Path $wslcfg) { Write-Output '.wslconfig:'; Get-Content $wslcfg } else { Write-Output '.wslconfig: no existe (WSL2 usa valores por defecto)' }
$raw = (& wsl.exe -l -v 2>&1 | Out-String) -replace "`0", ''
"wsl -l -v:"; $raw.Trim()
"wsl --version:"; ((& wsl.exe --version 2>&1 | Out-String) -replace "`0", '').Trim()

Section 'CONTENEDORES ACTIVOS (consumo instantaneo)'
docker stats --no-stream --format '{{.Name}}|cpu={{.CPUPerc}}|mem={{.MemUsage}}|memPerc={{.MemPerc}}|net={{.NetIO}}' 2>&1

Section 'DOCKER: CONTEOS Y ALMACENAMIENTO'
"contenedores_total=$((docker ps -a -q | Measure-Object).Count) activos=$((docker ps -q | Measure-Object).Count)"
"volumenes=$((docker volume ls -q | Measure-Object).Count) imagenes=$((docker image ls -q | Measure-Object).Count) redes=$((docker network ls -q | Measure-Object).Count)"
docker system df 2>&1

Section 'REDES DOCKER: SUBREDES 10.247.x EN USO'
docker network ls -q | ForEach-Object { docker network inspect $_ --format '{{.Name}}|{{range .IPAM.Config}}{{.Subnet}} {{end}}|internal={{.Internal}}' } | Where-Object { $_ -match '10\.247\.' } | Sort-Object

Section 'PUERTOS EN ESCUCHA (host)'
$procs = @{}; Get-Process | ForEach-Object { $procs[$_.Id] = $_.ProcessName }
Get-NetTCPConnection -State Listen | Sort-Object LocalPort | ForEach-Object {
  "{0}:{1} <- {2}" -f $_.LocalAddress, $_.LocalPort, $procs[[int]$_.OwningProcess]
} | Select-Object -Unique

Section 'ENERGIA Y SUSPENSION (lectura)'
powercfg /getactivescheme
$q = powercfg /q SCHEME_CURRENT SUB_SLEEP STANDBYIDLE 2>&1 | Out-String
($q -split "`n" | Where-Object { $_ -match 'Current (AC|DC) Power Setting Index|Subgroup|Power Setting GUID' }) -join "`n"
$h = powercfg /q SCHEME_CURRENT SUB_SLEEP HIBERNATEIDLE 2>&1 | Out-String
($h -split "`n" | Where-Object { $_ -match 'Current (AC|DC) Power Setting Index' }) -join "`n"
$bat = Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue
if ($bat) { "Bateria presente: estado=$($bat.BatteryStatus) carga=$($bat.EstimatedChargeRemaining)%" } else { 'Sin bateria (equipo de escritorio o sin dato)' }

Section 'CONECTIVIDAD SALIENTE CLOUDFLARE (solo TCP; UDP/QUIC 7844 no verificable desde aqui)'
foreach ($h2 in @('region1.v2.argotunnel.com', 'region2.v2.argotunnel.com')) {
  $r = Test-NetConnection -ComputerName $h2 -Port 7844 -WarningAction SilentlyContinue
  "$h2 :7844 TCP -> $($r.TcpTestSucceeded) (remoto=$($r.RemoteAddress))"
}
foreach ($h3 in @('api.cloudflare.com', 'update.argotunnel.com')) {
  $r = Test-NetConnection -ComputerName $h3 -Port 443 -WarningAction SilentlyContinue
  "$h3 :443 TCP -> $($r.TcpTestSucceeded)"
}

Section 'DNS ACTUAL (solo consulta; no se modifica nada)'
foreach ($n in @('manager.lumaes.store', 'api.lumaes.store', 'demo.lumaes.store', 'rem.lumaes.store')) {
  foreach ($t in @('A', 'AAAA', 'CNAME')) {
    $r = Resolve-DnsName -Name $n -Type $t -DnsOnly -ErrorAction SilentlyContinue
    if ($r) { $r | Where-Object { $_.Type -in 'A', 'AAAA', 'CNAME' } | ForEach-Object { "$n $($_.Type) -> $(if ($_.IPAddress) { $_.IPAddress } else { $_.NameHost })" } }
    else { "$n $t -> sin registro (NXDOMAIN o vacio)" }
  }
}
$ns = Resolve-DnsName -Name 'lumaes.store' -Type NS -DnsOnly -ErrorAction SilentlyContinue
if ($ns) { $ns | Where-Object { $_.Type -eq 'NS' } | ForEach-Object { "NS lumaes.store -> $($_.NameHost)" } } else { 'NS lumaes.store -> sin respuesta' }

Section 'CLOUDFLARED EXISTENTE (sin comandos ni tokens)'
docker inspect cloudflared --format 'imagen={{.Config.Image}} estado={{.State.Status}} red={{.HostConfig.NetworkMode}} reinicio={{.HostConfig.RestartPolicy.Name}}' 2>&1
$svc = Get-Service -Name 'cloudflared*' -ErrorAction SilentlyContinue
if ($svc) { $svc | ForEach-Object { "servicio_windows: $($_.Name) $($_.Status)" } } else { 'servicio_windows cloudflared: no instalado' }
