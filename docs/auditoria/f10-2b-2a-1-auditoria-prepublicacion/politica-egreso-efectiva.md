# F10.2B.2A.1 · Política de egreso efectiva y mediador separado

Implementada en [egress.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/egress.cjs) (`createMediator`, `startMediatorProcess`, `createPinnedLookup`, `isPublicIp`, `classifyAndValidate`) y probada como **proceso independiente** separado de `api` sobre la red aislada sintética (`b2a-egress`).

## Reglas vigentes por estado

- **`DESHABILITADO` y `PREPARACION` (estado comercial actual):** **cero egreso comercial**. Las 9 redes de [compose.commercial.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.yaml) son `internal: true`, `api` no posee transportes externos y `egress.cjs` rechaza cualquier llamada con `egress_denied` (`mode_blocked` o `stop_active`).
- **`AUTORIZACION_PUNTUAL` (exclusiva futura de `F10.2B.3`, probada sintéticamente):**
  1. `POST https://api.mercadolibre.com/oauth/token` **solo** con `grant_type=authorization_code` y llaves exactas `{ grant_type, client_id, client_secret, code, code_verifier, redirect_uri }`, sin query string ni redirecciones (`redirect: 'error'`).
  2. `GET https://api.mercadolibre.com/users/me` **solo** sin query string, enviando el token exclusivamente en cabecera `Authorization: Bearer <token>`.
- **`refresh_token` bloqueado:** cualquier intento de `grant_type=refresh_token` devuelve `403` (`refresh_blocked`).

## Controles técnicos contra evasión

- **Validación multicapa antes de socket:** método, origen exacto (`https://api.mercadolibre.com`), prohibición de literales IPv4/IPv6 (`ip_literal_denied`), usuario/clave/fragmento en URL y redirecciones HTTP `3xx` (`redirect_denied`).
- **Verificación síncrona de PostgreSQL (`installation`):** antes de enviar a red, el mediador verifica en PostgreSQL `NOT stopped`, `mode === 'AUTORIZACION_PUNTUAL'`, `generation` vigente y concesión no expirada.
- **Resolución DNS controlada (`createPinnedLookup` + `isPublicIp`):** rechaza resoluciones hacia `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `100.64.0.0/10`, `0.0.0.0/8`, `224.0.0.0/4+`, `::1`, `fc00::/7`, `fe80::/10` y `::ffff:*`, fijando la IP pública verificada al socket manteniendo SNI `api.mercadolibre.com`. Probado con resolvedor sintético devolviendo `169.254.169.254`.

## Topología futura recomendada para `F10.2B.3`

```
[api (red internal: callback/panel/data/cache/egress_net)]
          |  (HTTP/mTLS interno sin acceso a Internet)
          v
[egress (proceso/contenedor mediador dedicado en egress_net + egress_wan)]
          |  (Salida TCP 443 controlada únicamente a DNS públicos validados api.mercadolibre.com)
          v
[https://api.mercadolibre.com (solo /oauth/token authorization_code y /users/me)]
```

`postgres`, `redis`, `receiver`, `web` y `proxy` **permanecen permanentemente sin acceso a Internet** (`internal: true`); `api` carecerá de salida directa a la red pública, quedando toda conexión saliente mediada y auditada por `egress`.
