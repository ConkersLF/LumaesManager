# F10.2B.2B · Configuración de Cloudflare Access, WAF y privacidad en borde

Directrices técnicas exactas para el plan actual del propietario en Cloudflare (sin generar costos adicionales y sin tocar `rem.lumaes.store`), a aplicar por el propietario antes o durante la ventana autorizada de publicación.

## 1. Protección de `manager.lumaes.store` con Cloudflare Access + MFA

1. En **Cloudflare Zero Trust → Access → Applications → Add an application → Self-hosted**:
   - Subdominio/Host: `manager.lumaes.store` (todas las rutas; las rutas públicas de aplicación siguen acotadas por `proxy` a `/login`, `/logout`, `/integracion/mercadolibre`, `/integracion/mercadolibre/continue`, `/{start,confirm,revoke}`).
   - Política **Allow**: lista explícita de correos electrónicos autorizados del propietario / administradores.
   - Requisito adicional obligatorio (**Require / Authentication**): exigir **MFA** verificada en el proveedor de identidad / One-Time PIN + TOTP o WebAuthn, manteniendo sesión de Access acotada.
   - Además de Cloudflare Access, la aplicación impone login propio `OWNER` (`scrypt`, `__Host-owner` `SameSite=Strict`, `Secure`, `HttpOnly`).
2. **Cache Rule obligatoria:** **Bypass Cache** en `*manager.lumaes.store/*` (`cache-control: no-store` ya emitido en origen).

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
