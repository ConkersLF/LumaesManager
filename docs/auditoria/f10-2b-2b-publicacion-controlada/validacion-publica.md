# F10.2B.2B · Validación pública controlada (EJECUTADA EN `ML_MODE=PREPARACION`)

> **Estado: APROBADA.** Tras completar el propietario el aprovisionamiento, respaldo externo en Google Drive y políticas de Cloudflare (`Access + MFA`, `Cache Bypass`, `WAF`), se autorizó `TunnelUp` y se ejecutaron todas las comprobaciones públicas no comerciales en **`ML_MODE=PREPARACION`**, sin `Client Secret` ni consultas a Mercado Libre.

## 1. Diferencia entre validación privada y validación pública ejecutada

- **Validación privada previa:** `server.cjs`, mTLS, cuotas `preserve()`, `14/14` escenarios OAuth Chromium, `rehydrate` y `lumb2aprivate` P95 `4.205 ms`.
- **Validación real en Internet observada (`lumaescommercial-connector-1` conectado vía `4` enlaces QUIC):**
  1. **Resolución DNS y TLS borde/origen:** `manager.lumaes.store` y `api.lumaes.store` resuelven vía Cloudflare (`noTLSVerify: false` validado contra `proxy:8443` sin errores TLS).
  2. **Protección Access + MFA en `manager.lumaes.store`:** `GET https://manager.lumaes.store/integracion/mercadolibre` sin sesión → **`HTTP 302`** hacia `plain-limit-0b20.cloudflareaccess.com/cdn-cgi/access/login/manager.lumaes.store`. Tras Google + TOTP MFA + login `OWNER`, muestra **`Preparación`** con botón **`Conectar` deshabilitado**.
  3. **Rutas de `api.lumaes.store` sin desafío interactivo Access:**
     - `GET https://api.lumaes.store/auth/mercadolibre/prepare?state=probe_non_sensitive` → **`HTTP 403`** (`cache-control: no-store`, `cf-cache-status: DYNAMIC`).
     - `GET https://api.lumaes.store/auth/mercadolibre/callback?state=probe_non_sensitive` → **`HTTP 403`** (`cache-control: no-store`, `cf-cache-status: DYNAMIC`).
     - `POST https://api.lumaes.store/webhooks/mercadolibre` con JSON inválido y con `application_id` sintético ajeno (`9999999`) → **`HTTP 400`** (`cache-control: no-store`, `cf-cache-status: DYNAMIC`; WAF no bloqueó el endpoint ni generó `403`/HTML).
     - `GET https://api.lumaes.store/webhooks/mercadolibre` y `GET https://api.lumaes.store/no-existe` → **`HTTP 404`**; `demo.lumaes.store` → **`NXDOMAIN`**.
  4. **Puertos en host y servicios del propietario:** `VerifyClosed` (`0` puertos host en los `7` contenedores comerciales), `NO_HOST_PORTS_5432_6379_8443_LISTENING`, `quarantine` con `notices=0, flows=0, permissions=0, journal=0, api_audit=0` y **`https://rem.lumaes.store/`** en `HTTP 302` intacto.

## 2. Prohibiciones durante la comprobación pública de F10.2B.2B

- **Prohibido** pulsar autorización real en Mercado Libre, iniciar `AUTORIZACION_PUNTUAL`, introducir códigos OAuth reales o consultar órdenes/mensajes reales.
