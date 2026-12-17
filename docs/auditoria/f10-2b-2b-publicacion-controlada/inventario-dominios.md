# F10.2B.2B · Inventario de dominios, DNS y reglas de estado

Verificación DNS de solo lectura ejecutada mediante [commercial-host-inventory.ps1](file:///D:/Desarrollo/LumaesManager/scripts/commercial-host-inventory.ps1). **No se realizó ninguna modificación de DNS ni de certificados públicos.**

## 1. Estado DNS efectivo observado

| Dominio | Tipo / Resolución observada | Servidores autoritativos | Estado | Regla prevista |
|---|---|---|---|---|
| `rem.lumaes.store` | Resuelve `A` (`172.67.193.99`, `104.21.60.70`) y `AAAA` detrás de Cloudflare | `jaziel.ns.cloudflare.com`, `kia.ns.cloudflare.com` | **Activo / PROTEGIDO** | **Intocable** (túnel Guacamole independiente) |
| `manager.lumaes.store` | Sin registros `A` / `AAAA` / `CNAME` (`NXDOMAIN` / vacío) | `jaziel.ns.cloudflare.com`, `kia.ns.cloudflare.com` | **Pendiente de propietario** | `CNAME` proxyeado (nube naranja) al túnel `lumaes-commercial` + Cloudflare Access + MFA |
| `api.lumaes.store` | Sin registros `A` / `AAAA` / `CNAME` (`NXDOMAIN` / vacío) | `jaziel.ns.cloudflare.com`, `kia.ns.cloudflare.com` | **Pendiente de propietario** | `CNAME` proxyeado al túnel `lumaes-commercial`, expuesto únicamente `/auth/mercadolibre/(prepare|callback)` y `/webhooks/mercadolibre` |
| `demo.lumaes.store` | Sin registros `A` / `AAAA` / `CNAME` (`NXDOMAIN` / vacío) | `jaziel.ns.cloudflare.com`, `kia.ns.cloudflare.com` | **Reservado / Denegado (`404`)** | Mantener en `http_status:404` hasta aprobar contenido estático futuro |

## 2. Coincidencia exacta con la aplicación Mercado Libre aprobada (`1932960715884204`)

- Redirect URI registrada (sin modificar): `https://api.lumaes.store/auth/mercadolibre/callback`
- Notificaciones registradas (sin modificar): `https://api.lumaes.store/webhooks/mercadolibre`
- Página de demostración registrada (sin modificar): `https://demo.lumaes.store`
