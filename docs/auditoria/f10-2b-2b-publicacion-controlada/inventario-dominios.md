# F10.2B.2B · Inventario de dominios, DNS y reglas de estado

Verificación DNS y HTTPS pública ejecutada tras `TunnelUp`. **`rem.lumaes.store` permaneció intacto y `demo.lumaes.store` reservado en `NXDOMAIN`.**

## 1. Estado DNS y acceso público observado

| Dominio | Resolución observada | Servidores autoritativos | Estado efectivo | Regla verificada |
|---|---|---|---|---|
| `rem.lumaes.store` | Proxy Cloudflare (`2606:4700:3035::6815:3c46`, `2606:4700:3031::ac43:c163`) | `jaziel.ns.cloudflare.com`, `kia.ns.cloudflare.com` | **Activo / PROTEGIDO (`HTTP 302` Access)** | **Intocable** (túnel Guacamole independiente) |
| `manager.lumaes.store` | Proxy Cloudflare hacia `lumaes-commercial` | `jaziel.ns.cloudflare.com`, `kia.ns.cloudflare.com` | **Publicado y protegido** (`HTTP 302` Access + MFA cada 24 h + login `OWNER`) | Vista `Preparación` con `Conectar` deshabilitado verificada en PC y móvil |
| `api.lumaes.store` | Proxy Cloudflare hacia `lumaes-commercial` | `jaziel.ns.cloudflare.com`, `kia.ns.cloudflare.com` | **Publicado sin Access** | `/auth/...` → `403`, `POST /webhooks/mercadolibre` inválido → `400`, resto → `404` |
| `demo.lumaes.store` | Sin registros (`NXDOMAIN`) | `jaziel.ns.cloudflare.com`, `kia.ns.cloudflare.com` | **Reservado / Denegado (`404` en `tunnel.yml`)** | Sin exposición hasta aprobar contenido estático futuro |

## 2. Coincidencia exacta con la aplicación Mercado Libre aprobada (`1932960715884204`)

- Redirect URI registrada (sin modificar): `https://api.lumaes.store/auth/mercadolibre/callback`
- Notificaciones registradas (sin modificar): `https://api.lumaes.store/webhooks/mercadolibre`
- Página de demostración registrada (sin modificar): `https://demo.lumaes.store`
