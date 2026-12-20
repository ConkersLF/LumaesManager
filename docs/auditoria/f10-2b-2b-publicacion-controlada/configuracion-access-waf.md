# F10.2B.2B · Configuración de Cloudflare Access, WAF y privacidad en borde

Directrices aplicadas y verificadas en producción controlada (`ML_MODE=PREPARACION`) sobre Cloudflare Zero Trust (`plain-limit-0b20.cloudflareaccess.com`) para `lumaes.store` sin generar costos ni alterar `rem.lumaes.store`.

## 1. Protección verificada de `manager.lumaes.store` con Cloudflare Access + MFA + App Launcher

1. **Aplicación Access Self-hosted (`Lumaes Manager Commercial`):** `manager.lumaes.store`, política `Solo Luis` (`Allow` exclusivo al correo autorizado) con Google Auth + **MFA TOTP obligatoria cada `24` horas**.
2. **App Launcher (`Configuraciones de Access > App Launcher`):** habilitado con política `Solo Luis`, proveedores de identidad disponibles y `Deshabilitar MFA` únicamente para el propio portal de enrolamiento inicial (`/AddMfaDevice`), permitiendo registrar Google/Microsoft Authenticator sin bucles previos.
3. **Cache Rule activa:** **Bypass Cache** en `manager.lumaes.store` (`cache-control: no-store` desde origen) y rutas `/auth/mercadolibre/*`, `/webhooks/mercadolibre*` de `api.lumaes.store`.
4. **Rate Limiting Rule activa (Plan Free):** `120` peticiones `POST` en `10 s` por `ip.src` sobre `api.lumaes.store/webhooks/mercadolibre` (`Block` `10 s`). Comprobado en vivo que `POST` con JSON ajeno recibe `HTTP 400` desde `receiver` sin ser interceptado por desafíos HTML ni Access.

## 2. Exposición controlada de `api.lumaes.store` (sin desafío interactivo en Access)

- Las rutas `api.lumaes.store/auth/mercadolibre/prepare`, `/auth/mercadolibre/callback` y `/webhooks/mercadolibre` **no deben quedar detrás de una pantalla interactiva de login de Cloudflare Access**, ya que bloquearía las redirecciones OAuth y devolvería HTTP `302`/HTML a los `POST` de webhooks de Mercado Libre.
- En Cloudflare Access (si existiera una regla amplia de zona o aplicación sobre `api.lumaes.store`): configurar **Public Path Overrides** (o aplicaciones específicas más granulares con acción **Bypass → Include: Everyone**) **exclusivamente** para:
  - `/auth/mercadolibre/prepare`
  - `/auth/mercadolibre/callback`
  - `/webhooks/mercadolibre`
- Todas las demás rutas de `api.lumaes.store` permanecen bloqueadas en `404` por `tunnel.yml` y `server.cjs` (`proxy`).
- **Cache Rule obligatoria:** **Bypass Cache** para `*api.lumaes.store/auth/mercadolibre/*` y `*api.lumaes.store/webhooks/mercadolibre*`.

## 3. Reglas WAF y Rate Limiting en plan Free (restricciones verificadas)

Consultando la documentación oficial vigente de Cloudflare para **Free Plan**:

- **Límite de Rate Limiting en plan Free:** permite **1 regla de Rate Limiting** contabilizada estrictamente por **dirección IP (`ip.src`)** (los contadores por cabecera o cookies requieren planes superiores).
  - **Configuración recomendada de esa única regla (no destructiva):** aplicar sobre `http.host eq "api.lumaes.store" and http.request.uri.path eq "/webhooks/mercadolibre" and http.request.method eq "POST"` un umbral conservador (p. ej. `>= 120`–`300` peticiones / `10 s` por IP → acción `Block` corta de `10–60 s`) de forma que frene ráfagas abusivas desde una IP atacante sin descartar ráfagas legítimas de reintentos paralelos de Mercado Libre.
  - Si en la zona está activado **Bot Fight Mode** global en plan Free, tener presente la limitación documentada por Cloudflare de que **no se puede excluir mediante Custom Skip Rule** en el plan Free y puede desafiar clientes automatizados; probar inmediatamente con un `POST /webhooks/mercadolibre` sintético desde red externa autorizada si llega a `proxy` o si requiere ajustar el modo de bots en la zona.
- **No inventar IPs ni firmas:** Mercado Libre Marketplace **no publica una lista contractual estática de IPs ni firma HMAC en este flujo**; cualquier verificación rígida de rangos IP no documentados provocaría pérdida silenciosa de notificaciones reales.
- **Supresión de parámetros sensibles en logs (borde y origen):** `server.cjs` en origen **no** imprime `req.url`, cookies, `Authorization` ni cuerpos de webhook/OAuth; evitar en Cloudflare reglas Transform/Logpush que registren query strings completas de `/auth/mercadolibre/callback` (`code`, `state`, `error_description`).
