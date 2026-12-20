# F10.2B.2B · Configuración de Cloudflare Tunnel independiente (`lumaes-commercial`)

**Conectado y validado en `ML_MODE=PREPARACION`.** El túnel independiente `lumaes-commercial` quedó aprovisionado en `lumaescommercial_tunnelkey` (`65532:65532`, `0400`) y conectado vía `lumaescommercial-connector-1` con `4` enlaces QUIC activos (`dfw08`, `dfw06` y `qro02`). `cloudflared` existente de `rem.lumaes.store` (`guacamole_default`) permanece intacto.

## 1. Requisitos de conectividad verificados frente a documentación oficial de Cloudflare

De acuerdo con la documentación oficial vigente de Cloudflare Tunnel (`cloudflared`), el conector establece únicamente **conexiones salientes** sin requerir puertos entrantes abiertos en el router:

| Destino Cloudflare | Puerto / Protocolo | Uso | Estado comprobado en equipo Windows |
|---|---|---|---|
| `region1.v2.argotunnel.com` | **UDP `7844`** (QUIC principal) y **TCP `7844`** (fallback HTTP/2) | Enlaces redundantes post-cuánticos del túnel | **TCP `7844` → `True`** (`2606:4700:a0::1`); UDP `7844` no medible pasivamente con `Test-NetConnection` |
| `region2.v2.argotunnel.com` | **UDP `7844`** / **TCP `7844`** | Segundo centro de datos redundante | **TCP `7844` → `True`** (`2606:4700:a8::1`) |
| `api.cloudflare.com` | **TCP `443`** HTTPS | Registro/control de sesión del conector | **TCP `443` → `True`** |
| `update.argotunnel.com` | **TCP `443`** HTTPS | (Opcional; el override usa `--no-autoupdate`) | **TCP `443` → `True`** |

## 2. Reglas de ingreso y validación TLS en [tunnel.yml](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/tunnel.yml)

- `credentials-file: /run/secrets/tunnel.json` (solo en volumen `tunnelkey`, modo `0400`, UID `65532`).
- `originRequest`: **`originServerName: proxy`**, **`caPool: /run/secrets/proxy.crt`**, **`noTLSVerify: false`**, `connectTimeout: 5s`.
- Reglas `ingress` verificadas offline con `cloudflared@sha256:4955524aeaa... tunnel --config /etc/cloudflared/config.yml ingress validate` → **`Validating rules from /etc/cloudflared/config.yml OK`**:
  1. `manager.lumaes.store` → `https://proxy:8443`
  2. `api.lumaes.store` con `path: ^/(auth/mercadolibre/(prepare|callback)|webhooks/mercadolibre)$` → `https://proxy:8443`
  3. `demo.lumaes.store` → `http_status:404`
  4. Catch-all final → `http_status:404`

## 3. Override Compose dedicado ([compose.commercial.tunnel.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.tunnel.yaml))

- Resetea `network_mode: !reset null` respecto al perfil cerrado base y adjunta `connector` (`65532:65532`, `read_only`, `cap_drop: [ALL]`, `--no-autoupdate`, `mem_limit: 256m`, `pids_limit: 64`) **exclusivamente** a `edge` (`internal: true`) + `tunnel_out` (`10.247.145.144/28`).
- `connector` nunca comparte red ni volúmenes con PostgreSQL, Redis, `api`, `web` ni `receiver`, ni tiene acceso a `proxy/key` (únicamente lee `/run/secrets/proxy.crt`).
- **Implementación de cierre para arranque autónomo sin `cert.pem`:** `compose.commercial.tunnel.yaml` pasa `"${LUMAES_TUNNEL_ID:-lumaes-commercial}"` al final de `cloudflared tunnel run`; `provision.cjs tunnel-id` lee únicamente `TunnelID` desde `/keys/tunnel/tunnel.json` y `scripts/commercial-control.ps1 -Action TunnelUp` lo inyecta solo en memoria para `up -d` junto a `--profile prepare --profile tunnel`.
- **Pre-checks y enlaces verificados en logs reales de `lumaescommercial-connector-1`:** DNS `region1/region2` PASS, UDP QUIC `7844` PASS, TCP HTTP/2 `7844` PASS, Cloudflare API `443` PASS; protocolo primario activo: **`quic`** (`X25519MLKEM768`).
