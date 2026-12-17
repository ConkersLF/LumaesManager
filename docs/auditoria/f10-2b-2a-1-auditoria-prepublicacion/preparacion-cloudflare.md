# F10.2B.2A.1 · Preparación de Cloudflare Tunnel y Access

Configuración verificada offline mediante `cloudflared tunnel --config /etc/cloudflared/config.yml ingress validate` (`OK`, exit `0`) utilizando la imagen fijada en [compose.commercial.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.yaml), conservando **intacto** `rem.lumaes.store` y sin crear túneles reales ni modificar DNS.

## Matriz de hosts y reglas en [tunnel.yml](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/tunnel.yml)

| Hostname | Regla de ruta (`path`) | Destino interno | Cloudflare Access + MFA | Caché CDN / Logs |
|---|---|---|---|---|
| `manager.lumaes.store` | Todas (proxy restringe internamente a `/integracion/mercadolibre`, `/integracion/mercadolibre/continue`, `/login`, `/logout`, `/{start,confirm,revoke}`) | `https://proxy:8443` | **Obligatorio** (Access + IdP + MFA solo administradores autorizados) | **Bypass cache** (`cache-control: no-store`); sin cookies ni tokens en logs |
| `api.lumaes.store` | Exacto: `^/(auth/mercadolibre/(prepare|callback)|webhooks/mercadolibre)$` | `https://proxy:8443` | **Sin Access interactivo** (protegido por `__Host-flow`+`state`+PKCE en prepare/callback y validación estricta + WAF rate limit en webhooks) | **Bypass cache obligatorio** en `/auth/*` y `/webhooks/*`; **suprimir query strings** (`code`, `state`, `error_description`) en logs de proxy/borde |
| `api.lumaes.store` (otra ruta) | Cualquier otra ruta | `http_status:404` | Bloqueado antes de origen | Denegado |
| `demo.lumaes.store` | Todas (reservado hasta aprobación futura de contenido estático) | `http_status:404` | N/A | Bloqueado |
| Catch-all final | Obligatorio última regla | `http_status:404` | N/A | Denegado |

## Parámetros TLS al origen (`originRequest`)

- `originServerName: proxy`
- `caPool: /run/secrets/proxy.crt` (certificado público del proxy interno validado explícitamente)
- `noTLSVerify: false`
- `connectTimeout: 5s`

## Transición controlada de `connector` deshabilitado a túnel autorizado (en `F10.2B.2B`)

1. Mantener `connector` en `profiles: [future]` (`network_mode: none`, `entrypoint: ["cloudflared","--version"]`) durante todo `F10.2B.2A.1` y validación previa.
2. En `F10.2B.2B`, tras autorización del propietario: crear túnel independiente nuevo, montar `/run/secrets/tunnel.json:ro` y `/run/secrets/proxy.crt:ro`, crear override Compose dedicado que conecte `connector` exclusivamente a la red `edge` (`internal` con salida HTTPS solo de `cloudflared` al borde Cloudflare o puente saliente del túnel), activar Cloudflare Access + MFA en `manager.lumaes.store` y regla WAF sin desafío interactivo para `api.lumaes.store/auth/mercadolibre/*` y `/webhooks/mercadolibre`, y comprobar `403` en `callback`/`prepare`/`start` mientras siga `ML_MODE=PREPARACION`.
