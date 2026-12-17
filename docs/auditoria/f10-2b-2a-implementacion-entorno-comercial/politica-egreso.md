# F10.2B.2A · Política de egreso

La restricción de salida comercial se aplica simultáneamente en dos capas independientes:

## 1. Capa de red (Docker Compose)

- Todas las redes de [compose.commercial.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.yaml) (`edge`, `front`, `intake`, `callback`, `panel`, `data`, `inbox`, `cache`, `paneldb`) están declaradas con `internal: true`.
- Verificación empírica dentro de `lumb2aprivate-api-1`: tanto la resolución DNS (`api.mercadolibre.com`) como la conexión directa (`https://1.1.1.1`) fallaron inmediatamente sin salida a Internet (`dnsFailed: true`, `netFailed: true`).

## 2. Capa de aplicación (`oauth.cjs` y `server.cjs`)

- `policy(method, url)` en [oauth.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/oauth.cjs) admite únicamente:
  - `POST https://api.mercadolibre.com/oauth/token`
  - `GET https://api.mercadolibre.com/users/me` (sin query params)
- Bloquea con `egress_denied`: `/orders/search`, `/orders/*`, `/messages/*`, `/items/*`, `/shipments/*`, `PUT`, `PATCH`, `DELETE`, URLs arbitrarias y redirecciones (`redirect: 'error'`).
- En `server.cjs`, el proceso `api` comercial en `ML_MODE=PREPARACION` no instancia transporte saliente alguno (`callbackRequest(req, null)`).
