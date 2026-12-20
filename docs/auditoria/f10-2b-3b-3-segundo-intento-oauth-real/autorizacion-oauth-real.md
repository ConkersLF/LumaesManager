# Ejecución de la autorización OAuth real (`Segundo intento`)

## Apertura de ventana puntual (`Sección 18`)

- **Acción:** `scripts/commercial-control.ps1 -Action OpenAuthWindow -WindowTtlSec 600 -ProjectName lumaescommercial -ExtraComposeFiles @($ov)`
- **`windowId`:** `4bd17e7d-547a-4d5f-80f5-018b8da43246`
- **`generation`:** `1`
- **`mode`:** `AUTORIZACION_PUNTUAL`
- **`opened_at`:** `2026-12-18T03:39:33.707Z`
- **`expires_at`:** `2026-12-18T03:49:33.712Z` (600 s)

## Flujo humano y canje (`Sección 19`)

1. El propietario accedió a `https://manager.lumaes.store/integracion/mercadolibre`, superó Cloudflare Access y MFA e inició sesión como `OWNER`.
2. Inicialmente el panel mostró el estado histórico del primer intento (`rejected` / `scope_invalid`) junto al botón activo **`Autorizar puntual`** habilitado para la nueva ventana.
3. A las `2026-12-18T03:42:58.699Z` se creó el segundo flujo OAuth (`flows.created`), el propietario autorizó personalmente la aplicación en Mercado Libre, regresó al panel y pulsó **Continuar en Lumaes** y **Confirmar canje** una sola vez.
4. El coordinador ejecutó un único intercambio `POST https://api.mercadolibre.com/oauth/token` (`grant_type=authorization_code`, PKCE `S256`) a través de `egress_mediator` a las `2026-12-18T03:43:21.104Z`, recibiendo **HTTP 200** en `387 ms` (`439 ms` totales observados por `oauth_internal`).
5. La validación local de `scope` en `oauth_internal` rechazó el payload por **`scope_unexpected`** (`length: 375`), interrumpiendo el flujo antes de invocar `GET /users/me`.
6. El panel mostró: `Error · Autorización rechazada o incierta (Permisos OAuth inesperados devueltos por Mercado Libre).`

## Transición de estados en base comercial

- **`flows` (intento 2):** `created = 2026-12-18T03:42:58.699Z` → `updated = 2026-12-18T03:43:21.148Z` · `status = 'rejected'` · `reason = 'scope_unexpected'` · `has_code = false` · `has_verifier = false` · `custody = false`.
- **`flows` (intento 1 preservado):** `status = 'rejected'` · `reason = 'scope_invalid'` · `created = 2026-12-18T03:02:06.589Z` · `updated = 2026-12-18T03:03:19.326Z`.
- **`auth_windows` (intento 2):** `status = 'consumed'` · `closed_at = 2026-12-18T03:43:21.149Z` · `token_calls = 1` · `me_calls = 0` · `close_reason = 'exchange_scope_unexpected'`.
