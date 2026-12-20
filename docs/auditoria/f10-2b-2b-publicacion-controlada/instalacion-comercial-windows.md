# F10.2B.2B · Instalación comercial controlada en Windows (Docker Desktop + WSL2)

Procedimiento técnico reproducible para el proyecto independiente **`lumaescommercial`** en Windows 11 Pro sin afectar los entornos del propietario ni depender de rutas absolutas de Windows dentro del manifiesto portátil.

## 1. Arquitectura de composición en Windows

- **Manifiesto base portátil (Linux / Windows):** [compose.commercial.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.yaml) (`name: lumaescommercial`, cero `ports:`, cero rutas Windows, redes `internal: true`, `ML_MODE: PREPARACION`, `APP_ENV: commercial`, volumen `tunnelkey` añadido para exportar únicamente `proxy.crt` hacia `connector`).
- **Override Windows / WSL2 sin colisiones de red:** [compose.commercial.windows.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.windows.yaml) fija subredes `/28` en `10.247.145.0/24` (`.0/28` a `.128/28`) evitando colisión con las `123` redes actuales (`10.247.106`–`142`) y dejando protegido el bloque `134` de `lumaf12local`.
- **Override del túnel independiente:** [compose.commercial.tunnel.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.tunnel.yaml) incorpora `connector` (`--profile tunnel`, `user: 65532:65532`) solo cuando el propietario complete Cloudflare.

## 2. Estado efectivo de la instancia comercial en Windows tras el cierre de `F10.2B.2B`

- Los `9` volúmenes aprovisionados inicialmente en `F10.2B.2B.1` (`admin`, `apikey`, `pgdata`, `pgkey`, `proxykey`, `receiverkey`, `rediskey`, `tunnelkey`, `webkey`) más `redisdata` se encuentran operando en modo **`ML_MODE=PREPARACION`** con `CLIENT_DEFERRED`.
- Los **`7` servicios activos** (`postgres`, `redis`, `api`, `web`, `receiver`, `proxy`, `connector`) permanecen sanos con:
  - `ML_MODE=PREPARACION` y `APP_ENV=commercial`;
  - botón de conexión real `<button type="button" disabled>Conectar</button>` en `/integracion/mercadolibre`;
  - `GET /auth/mercadolibre/prepare`, `callback` y `POST /integracion/mercadolibre/*` devolviendo `403`;
  - `0` puertos publicados al host (`VerifyClosed` OK, `NO_HOST_PORTS_5432_6379_8443_LISTENING`);
  - `0` datos sintéticos, `0` agentes `F13`, `0` WireMock y `0` egreso comercial (`notices=0`, `flows=0`, `api_audit=0`).

## 3. Verificación de energía y compilación en Windows (`alternativa A`)

1. **Energía comprobada (`powercfg`):** `STANDBYIDLE=0` e `HIBERNATEIDLE=0` en corriente alterna (`AC`).
2. **Construcción verificada de imagen:** `docker build -f infrastructure/commercial/Dockerfile -t lumaescommercial:2a .` (`sha256:480abfef...`, aprobada tras el último cambio).
3. **Validación de sintaxis Compose combinada:** comprobada con `config --quiet` y `cloudflared ... ingress validate` (`Validating rules from /etc/cloudflared/config.yml OK`).
