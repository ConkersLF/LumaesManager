# F10.2B.2A · Preparación de Cloudflare Tunnel y Access

Configuración preparada en [tunnel.yml](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/tunnel.yml) y perfil `future` de [compose.commercial.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.yaml).

## Aislamiento respecto a `rem.lumaes.store`

- No reutiliza el contenedor `cloudflared`, credencial, red (`guacamole_default`) ni registros DNS de `rem.lumaes.store`.
- En F10.2B.2A el servicio `connector` permanece bajo `profiles: [future]`, `network_mode: none` y `entrypoint: ["cloudflared","--version"]` (verificado offline: `cloudflared version 2026.10.7`, salida `0`).
- Ningún túnel real ni credencial de Cloudflare fue iniciado o creado.

## Reglas definidas en `tunnel.yml`

1. `credentials-file: /run/secrets/tunnel.json` (solo montaje externo futuro).
2. `originRequest`: `originServerName: proxy`, `caPool: /run/secrets/proxy.crt`, `noTLSVerify: false`, `connectTimeout: 5s`.
3. `manager.lumaes.store` → `https://proxy:8443` (requerirá **Cloudflare Access con MFA** y lista explícita de administradores autorizados antes de asignar DNS, manteniendo adicionalmente la autenticación `OWNER` propia en origen).
4. `api.lumaes.store` con `path: ^/(auth/mercadolibre/callback|webhooks/mercadolibre)$` → `https://proxy:8443` (sin desafío interactivo de Access para permitir el callback OAuth del navegador y el POST servidor-a-servidor del webhook, manteniendo validación estricta de `state`, `__Host-flow` y envolvente en origen; deshabilitar cacheo y registro de query strings en borde).
5. `demo.lumaes.store` → `http_status:404` hasta aprobar contenido estático separado.
6. Regla final obligatoria: `- service: http_status:404`.
