# F10.2B.2B · Instalación comercial controlada en Windows (Docker Desktop + WSL2)

Procedimiento técnico reproducible para el proyecto independiente **`lumaescommercial`** en Windows 11 Pro sin afectar los entornos del propietario ni depender de rutas absolutas de Windows dentro del manifiesto portátil.

## 1. Arquitectura de composición en Windows

- **Manifiesto base portátil (Linux / Windows):** [compose.commercial.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.yaml) (`name: lumaescommercial`, cero `ports:`, cero rutas Windows, redes `internal: true`, `ML_MODE: PREPARACION`, `APP_ENV: commercial`, volumen `tunnelkey` añadido para exportar únicamente `proxy.crt` hacia `connector`).
- **Override Windows / WSL2 sin colisiones de red:** [compose.commercial.windows.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.windows.yaml) fija subredes `/28` en `10.247.145.0/24` (`.0/28` a `.128/28`) evitando colisión con las `123` redes actuales (`10.247.106`–`142`) y dejando protegido el bloque `134` de `lumaf12local`.
- **Override del túnel independiente:** [compose.commercial.tunnel.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.tunnel.yaml) incorpora `connector` (`--profile tunnel`, `user: 65532:65532`) solo cuando el propietario complete Cloudflare.

## 2. Garantías de portabilidad y estado cerrado inicial

- Los volúmenes comerciales reales `lumaescommercial_*` **permanecen vírgenes/vacíos** tras concluir F10.2B.2B para no contaminarlos con llaves sintéticas de prueba ni disparar el rechazo de reinstalación de `provision.cjs`.
- El arranque por defecto (`scripts/commercial-control.ps1 -Action Up`) levanta **exclusivamente** `postgres`, `redis`, `api`, `web`, `receiver` y `proxy` en perfil `prepare` con:
  - `ML_MODE=PREPARACION` y `APP_ENV=commercial`;
  - botón de conexión real `<button type="button" disabled>Conectar</button>`;
  - `GET /auth/mercadolibre/prepare`, `callback` y `POST /integracion/mercadolibre/*` devolviendo `403`;
  - `0` puertos publicados al host (`ports={}`);
  - `0` datos sintéticos, `0` agentes `F13`, `0` WireMock y `0` egreso comercial.

## 3. Verificación previa obligatoria en host Windows antes de activar el túnel

1. **Evitar suspensión automática del equipo:** comprobar y desactivar temporalmente hibernación/suspensión en corriente alterna mientras `lumaes-commercial` deba responder webhooks o consola:
   ```powershell
   powercfg /change standby-timeout-ac 0
   powercfg /change hibernate-timeout-ac 0
   ```
2. **Construcción verificada de imagen:** `docker compose -f infrastructure/docker/compose.commercial.yaml build provision` (`lumaescommercial:2a` ya construida y probada).
3. **Validación de sintaxis Compose combinada:** comprobada con `configs --quiet` exit `0` uniendo `compose.commercial.yaml` + `compose.commercial.windows.yaml` + `compose.commercial.tunnel.yaml`.
