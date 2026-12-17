# F10.2B.2A · Arquitectura comercial efectiva

El entorno comercial `lumaescommercial` opera separado del monolito de desarrollo y testing (`lumaes-manager` y `lumaaudit*`), sin compartir base de datos, Redis, sesiones, claves ni redes.

```
[Cloudflare Future] --(túnel deshabilitado: network_mode none)--> [proxy :8443]
                                                                      |
      +-------------------------------+-------------------------------+
      | (red front, mTLS)             | (red callback, mTLS)          | (red intake, mTLS)
      v                               v                               v
  [web :8443] <----(red panel)----> [api :8443]                 [receiver :8443]
      |                               |       |                       |
      | (red paneldb: rol panel)      |       | (red cache)           | (red inbox: rol intake)
      |                               v       v                       |
      |                          [redis :6379]                        |
      +------------------------> [postgres :5432] <-------------------+
                                 (red data: roles oauth/archive/postgres)
```

## Principios efectivos

- **Cero exposición de puertos en host:** `compose.commercial.yaml` no define `ports`.
- **Cero egreso en F10.2B.2A:** las 9 redes (`edge`, `front`, `intake`, `callback`, `panel`, `data`, `inbox`, `cache`, `paneldb`) son `internal: true`.
- **Separación de planos:** `receiver` (`intake`) nunca toca Redis, `client`, `vault`, `pkce` ni `flows`; `web` (`panel`) nunca lee `tokens`, `code`, `verifier` ni secretos OAuth; `proxy` no tiene credenciales SQL ni de Redis.
- **Sin componentes de prueba o ejecución autónoma:** ausentes `worker`, `WireMock`, `OAuthFake`, `seed` y extensiones F13.
