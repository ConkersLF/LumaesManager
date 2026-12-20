# Evidencia histórica existente en el repositorio

Se inspeccionaron únicamente archivos autorizados del repositorio (`docs/auditoria/**`, `infrastructure/commercial/**`, `apps/api/src/market/**`, `apps/api/test/**`, `CHANGELOG.md`, `docs/PROJECT_STATUS.md`, `docs/HANDOFF.md`), sin acceder a perfiles de navegador, cookies, contraseñas, almacenes de credenciales ni secretos.

## 1. Documentación histórica de la aplicación (`F10.2B.2` y previas)

| Archivo del repositorio | Evidencia verificable conservada | Límite / Vacío |
|---|---|---|
| [configuracion-mercadolibre-aprobada.md](../f10-2b-2-preparacion-infraestructura-comercial/configuracion-mercadolibre-aprobada.md) | Confirma aplicación `Lumaes Manager` (`lumaesmanager`, App ID `1932960715884204`) aprobada en producción el 17-dic-2026; Redirect `https://api.lumaes.store/auth/mercadolibre/callback`, Webhook `https://api.lumaes.store/webhooks/mercadolibre`, Demo `https://demo.lumaes.store`; Authorization Code, Refresh Token, PKCE y unidad Mercado Libre habilitados; Test, Client Credentials y VIS apagados. | Registro textual del propietario; no contiene captura ni exportación JSON del DevCenter con nombres técnicos de scopes. |
| [permisos-funcionales.md](../f10-2b-2-preparacion-infraestructura-comercial/permisos-funcionales.md) | Registra los permisos funcionales declarados: Usuarios (R/W), Comunicaciones pre/posventa (R/W), Facturación de venta (R), Ventas y envíos (R); sin Publicación y sincronización, Publicidad, Métricas ni Promociones; tópicos `orders_v2`, `messages` (`Created`/`Read`) y `payments`. | Describe módulos en español del DevCenter; no registra identificadores URN ni `offline_access` en forma literal devuelta por API. |
| [preparacion-oauth-real.md](../f10-2b-2-preparacion-infraestructura-comercial/preparacion-oauth-real.md) y [politica-lectura-comercial.md](../f10-2b-2-preparacion-infraestructura-comercial/politica-lectura-comercial.md) | Definen política de rutas (`POST /oauth/token`, futuro `GET /users/me`, futuros GET acotados) y host mexicano `auth.mercadolibre.com.mx`. | Explícitamente declaran que los permisos efectivos del proveedor aún no habían sido comprobados. |
| [matriz-endpoints-permisos.md](../f08-adaptador-mercadolibre/matriz-endpoints-permisos.md) y [connection.ts](../../../apps/api/src/market/connection.ts#L57-L70) | El adaptador TypeScript previo modela nombres de permisos internos (`identity`, `orders`, `items`, `shipments`, `messages`, `feeds`) y valida `requiredScopes` configurable, subrayando que los nombres internos no equivalen a scopes otorgados. | No fija scopes reales de producción ni contiene respuestas reales del proveedor. |

## 2. Evidencia de intentos reales (`F10.2B.3B.2` y `F10.2B.3B.3`)

- **Intento 1 (`2026-12-18T03:03:19.320Z`):** `POST /oauth/token` HTTP `200` (`445 ms`); `flows` registró `rejected` / `scope_invalid` (`scope = null`); no se ejecutó `GET /users/me`.
- **Intento 2 (`2026-12-18T03:43:21.104Z`):** `POST /oauth/token` HTTP `200` (`387 ms`); `api` emitió exclusivamente log saneado `{"event":"oauth_scope","reason":"scope_unexpected","length":375}`; `flows` registró `rejected` / `scope_unexpected` (`scope = null`).
- **Imágenes almacenadas en el repositorio:** Se revisó el listado de archivos gráficos (`.png`/`.jpg`) existentes en `docs/`: todos corresponden a capturas de UI (`f04`, `f10-2a-1`, `f12-6a`, `ui-reference/v01..v03`). No existe ninguna captura del panel de permisos de Mercado Libre Developers ni registros JSON reales de respuestas pasadas.

## 3. Conclusión de suficiencia local

**No existe evidencia local suficiente** para determinar qué tokens exactos conformaron los 375 caracteres devueltos por Mercado Libre ni para acreditar la correspondencia URN de `1932960715884204`.
