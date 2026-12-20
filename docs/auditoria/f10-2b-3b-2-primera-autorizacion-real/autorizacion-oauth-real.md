# F10.2B.3B.2 · Autorización OAuth real en ventana puntual (Bloques F y G)

## 1. Apertura controlada (Bloque F)

- **Comando ejecutado:**
  ```powershell
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-control.ps1 -Action OpenAuthWindow -WindowTtlSec 600 -ProjectName lumaescommercial
  ```
- **Resultado registrado en `auth_windows`:**
  - `windowId`: `f7b6179f-f5bb-410d-ba22-26f40aa4658d`
  - `generation`: `1`
  - `mode`: `AUTORIZACION_PUNTUAL`
  - `opened_at`: `2026-12-18T02:59:16.828Z`
  - `expires_at`: `2026-12-18T03:09:16.835Z` (`600` s)
- **Servicios tras apertura:** `egress`, `api` y `web` recreados saludables en `sha256:e703a7966c10d1726bb23140c13e1f7e1fb391ae58b853e381d67ca6f3181871`; los 5 servicios base mantuvieron sus `Id` y `StartedAt`.

---

## 2. Flujo humano en navegador (Bloque G)

Cronología verificada mediante `public.journal` y capturas visuales saneadas:

1. **`03:02:06.589Z` (`pending`):** Propietario superó Cloudflare Access + MFA en `https://manager.lumaes.store/integracion/mercadolibre`, inició sesión como `OWNER` y pulsó **Autorizar puntual** (`permissions` registró el ticket único interno de ese flujo).
2. **`03:02:06.800Z` (`pending`):** Redirección segura vía `api.lumaes.store/auth/mercadolibre/prepare` hacia `auth.mercadolibre.com.mx` con PKCE `S256` y cookie `__Host-flow`.
3. **`03:02:19.369Z` (`returned`):** Propietario completó consentimiento en Mercado Libre México; el callback real aterrizó en `api.lumaes.store/auth/mercadolibre/callback` y redirigió sin parámetros en URL a `https://manager.lumaes.store/integracion/mercadolibre/continue` (*"Retorno OAuth · Regreso seguro registrado sin parámetros en URL · Continuar en Lumaes"*).
4. **`03:03:18.859Z` (`exchanging`):** Propietario pulsó **Continuar en Lumaes** y una sola vez **Confirmar canje**.
5. **`03:03:19.320Z` (`POST /oauth/token` HTTP 200):** Mercado Libre aceptó App ID `1932960715884204`, Client Secret, `redirect_uri`, `code` y `code_verifier`, respondiendo **`HTTP 200`** en `445 ms`.
6. **`03:03:19.326Z` (`rejected`, `reason='scope_invalid'`):** `validateOAuthScopes(token.scope)` rechazó el campo `scope` devuelto por Mercado Libre antes de consultar `/users/me` ni persistir custodia. El panel mostró:
   *"Error · Autorización rechazada o incierta (Formato o valores inválidos en scope devuelto por Mercado Libre)."*
7. La ventana pasó a `status='consumed'`, `close_reason='exchange_scope_invalid'` (`closed_at='2026-12-18T03:03:19.327Z'`), `token_calls=1`, `me_calls=0`. No se recargó el callback ni se repitió el código.
