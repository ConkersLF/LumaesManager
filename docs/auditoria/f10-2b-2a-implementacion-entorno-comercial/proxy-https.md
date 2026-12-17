# F10.2B.2A · Proxy HTTPS interno

Implementado en el rol `proxy` de [server.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/server.cjs) sobre TLS 1.2+ (`8443` interno sin puertos publicados en host).

## Matriz efectiva de enrutamiento

| Host | Método y ruta exacta | Destino interno | Comportamiento verificado |
|---|---|---|---|
| `manager.lumaes.store` | `GET /integracion/mercadolibre`, `POST /login`, `POST /logout`, `POST /integracion/mercadolibre/{start,confirm,revoke}` | `web:8443` (red `front`) | `401` sin sesión; `403` en mutaciones OAuth bajo `PREPARACION` y en `/login` bajo `STOP` |
| `api.lumaes.store` | `GET /auth/mercadolibre/callback` | `api:8443` (red `callback`) | `403` en `PREPARACION` (servicio `null`); `414` si ruta > 4096 bytes |
| `api.lumaes.store` | `POST /webhooks/mercadolibre` | `receiver:8443` (red `intake`) | `200`/`400`/`413`/`415`/`503` según validación y persistencia |
| `demo.lumaes.store` | Cualquier ruta | Denegado en `proxy` | `404` hasta aprobar contenido estático separado |
| Cualquier otro host o ruta (`/lab`, `/admin/*`, `/metrics`, `/docs`, `proxy`) | Cualquiera | Denegado en `proxy` | `404` |

## Controles de seguridad en proxy y backends

- **TLS validado y mTLS:** `proxy` valida el certificado de `web`, `api` y `receiver` mediante sus certificados públicos montados (`ca: trust[target]`, `servername: target`, sin `noTLSVerify`). Cuando se aprovisionan certificados de pares (`web/proxy`, `api/proxy`, `receiver/proxy`), los backends exigen mTLS (`requestCert: true, rejectUnauthorized: true`).
- **Cabeceras de seguridad:** `cache-control: no-store`, `referrer-policy: no-referrer`, `x-content-type-options: nosniff`, `content-security-policy: default-src 'none'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'`, `strict-transport-security: max-age=86400`.
- **Reenvío acotado:** `proxy` solo reenvía `host`, `cookie`, `content-type`, `origin`, `sec-fetch-site` y `x-csrf-token`; limita cuerpos a 8192 bytes y aplica corte de tasa por proceso (`300 req/s`) sin registrar `query`, cookies, códigos ni tokens.
