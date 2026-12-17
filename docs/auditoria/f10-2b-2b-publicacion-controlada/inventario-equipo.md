# F10.2B.2B · Inventario efectivo del equipo Windows y plataforma Docker/WSL2

Medición de solo lectura ejecutada mediante [commercial-host-inventory.ps1](file:///D:/Desarrollo/LumaesManager/scripts/commercial-host-inventory.ps1) sobre el equipo destinado a la **Alternativa A** transitoria.

## 1. Hardware, sistema operativo y almacenamiento

| Recurso | Medición real observada | Observación técnica |
|---|---|---|
| **Sistema operativo** | `Microsoft Windows 11 Pro 10.0.26300` (`64 bits`, `Build 26300`) | `PartOfDomain=False`, equipo `ASUS` (`System Product Name`) |
| **Procesador** | `AMD Ryzen 7 5700X 8-Core Processor` (`8` núcleos / `16` lógicos, `3401 MHz`) | Uso instantáneo CPU del host al momento de captura: `5 %` |
| **RAM física instalada** | `31.91 GiB` (`33,460,900 KiB`) | Libre en línea base previa a `lumb2aprivate`: `11.91 GiB`–`12.01 GiB` (`12,590,512 KiB`) |
| **Disco `C:` (NTFS)** | `475.76 GB` totales / **`218.86 GB` libres** | Aloja el almacén virtual de Docker Desktop en WSL2 (`docker_data.vhdx = 146.88 GB`, `ext4.vhdx = 0.09 GB`) |
| **Disco `D:` (NTFS)** | `931.41 GB` totales / **`892.1 GB` libres** | Aloja el repositorio `D:\Desarrollo\LumaesManager` |

## 2. Docker Desktop y subsistema WSL2

- **Motor Docker:** `29.9.2` (`linux/amd64`), Docker Compose `5.6.1`, RootDir `/var/lib/docker`, Driver `overlayfs`.
- **WSL2:** versión `3.0.5.0`, kernel Linux `6.18.58.1-1`, distribución activa `* docker-desktop` (`WSL 2`).
- **Asignación real WSL2:** no existe `%USERPROFILE%\.wslconfig`; por omisión WSL2 reserva **`16` vCPU** y **`15.57 GiB` (`16,722,558,976 B`)** de RAM compartida para todos los contenedores Linux simultáneos (`27` activos actuales + entorno comercial cuando arranque).

## 3. Energía, red, cortafuegos y conectividad saliente Cloudflare

- **Esquema de energía (`powercfg /q SCHEME_CURRENT`):** plan `Equilibrado`; **suspensión en corriente alterna (`STANDBYIDLE`) = `0x00002a30` (`10 800 s` = `3 horas`)** e **hibernación AC (`HIBERNATEIDLE`) = `0x00002a30` (`3 horas`)**. **Riesgo operativo alto:** con un túnel activo sin intervención de teclado, Windows suspenderá los contenedores tras 3 horas de inactividad.
- **Windows Firewall:** perfiles `Domain`, `Private` y `Public` activos (`Enabled=True`). No requiere abrir puertos entrantes para Cloudflare Tunnel.
- **Pruebas de conectividad saliente (TCP desde host):**
  - `region1.v2.argotunnel.com:7844` → `True` (`2606:4700:a0::1`)
  - `region2.v2.argotunnel.com:7844` → `True` (`2606:4700:a8::1`)
  - `api.cloudflare.com:443` → `True`
  - `update.argotunnel.com:443` → `True`
  - *Nota:* UDP/QUIC en puerto `7844` (transporte principal de `cloudflared`, con fallback TCP/HTTP2 en `7844`) no es verificable pasivamente con `Test-NetConnection -Port`; se validará al arrancar el conector autorizado.
- **Bloques de red Docker ocupados:** `10.247.106`–`108`, `111`–`134` (`134` = `lumaf12local`), `136`–`142` (`142` = `lumb2aprivate`). Bloque asignado sin colisión para `lumaescommercial`: **`10.247.145.0/24`** vía [compose.commercial.windows.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.windows.yaml).

## 4. Dictamen de capacidad en el equipo actual

Con `~12 GiB` libres en host y `15.57 GiB` en WSL2, el entorno comercial inicial (`~110–180 MiB` efectivos medidos) **cabe holgadamente** junto a los `27` contenedores actuales sin afectar `lumaf12local`, `lumaes-manager`, `Guacamole` ni `rem.lumaes.store`, a condición de: **(a)** desactivar suspensión/hibernación AC si habrá disponibilidad continua; **(b)** mantener apagados los proyectos de auditoría (`lumaaudit*`, `lumb2aprivate`) cuando no se usen; y **(c)** programar limpieza selectiva futura si el crecimiento de `docker_data.vhdx` (`146.88 GB`) reduce `C:`.
