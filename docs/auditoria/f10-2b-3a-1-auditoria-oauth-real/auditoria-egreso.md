# Auditoría del mediador de egreso comercial · F10.2B.3A.1

Componentes auditados: `infrastructure/commercial/egress.cjs`, `infrastructure/commercial/server.cjs`, `infrastructure/commercial/guard_v3.sql`, `infrastructure/docker/compose.commercial.egress.yaml`, `infrastructure/docker/compose.commercial.egress.windows.yaml`.

---

## 1. Controles verificados del mediador (`egress.cjs`)

| Control | Implementación verificada | Evidencia negativa probada |
|---|---|---|
| **mTLS e identidad de par interno** | TLS `minVersion: 'TLSv1.2'`, `requestCert: true`, `rejectUnauthorized: true`, CA `[selfCert, apiPeer]`, validación CN `allowedPeerCn: 'api'` sobre el certificado presentado (`peer_denied`). | Conexión sin cert cliente rechazada en handshake TLS; conexión con cert no-`api` (p. ej. cert de `egress`) -> `401 peer_denied`. |
| **Estado del entorno y modo** | Lee instalación y ventana activa desde PostgreSQL vía `getGrant()` + `ML_MODE`. En `PREPARACION`, `DESHABILITADO` o `stopped=true` rechaza antes de evaluar egreso. | Solicitud válida en `PREPARACION` -> `403 mode_blocked`. |
| **Host y protocolo exactos** | Exige URL HTTPS estricta, puerto vacío/implícito (`''`), sin credenciales en URL (`username`/`password`), sin redirecciones (`redirect: 'manual'` -> `redirect_blocked` en HTTP `3xx`). Solo acepta `https://api.mercadolibre.com`. | `https://evil.test/...` -> `403 host_denied`; redirección `302` externa -> `502 redirect_blocked`. |
| **Bloqueo de IP literal / DNS** | Rechaza IPs IPv4/IPv6 literales en hostname (`ip_literal_denied`) y resuelve DNS validando que las IPs resueltas sean públicas (bloquea loopback, privadas RFC1918, link-local, CGNAT, multicast / `private_ip_denied`). | `https://127.0.0.1/users/me` -> `403 ip_literal_denied`. |
| **Método HTTP y ruta exacta** | Únicamente:<br>1) `POST /oauth/token` (`oauth_exchange`)<br>2) `GET /users/me` (`users_me`, `search === ''`). | `GET /orders/search`, `GET /orders/123`, `GET /messages/...`, `POST /messages/...` -> `403 route_denied`; `GET /users/me?x=1` -> `403 query_denied`. |
| **Validación de `POST /oauth/token`** | Exige exactamente 6 llaves (`REQUIRED_EXCHANGE_KEYS`: `grant_type`, `client_id`, `client_secret`, `code`, `code_verifier`, `redirect_uri`), sin parámetros extra (`extra_params_denied` / `missing_exchange_param`), `grant_type === 'authorization_code'` (`refresh_token` -> `403 refresh_blocked`), `client_id === '1932960715884204'` (`invalid_client_id`), `redirect_uri === 'https://api.lumaes.store/auth/mercadolibre/callback'` (`invalid_redirect_uri`), PKCE `code_verifier` (`43..128` en producción `enforceWindowDb`). | `grant_type=refresh_token` -> `refresh_blocked`; `client_id=7007` -> `invalid_client_id`; `redirect_uri` distinto -> `invalid_redirect_uri`; parámetros extra -> rechazados antes de consumir presupuesto. |
| **Vinculación de token para `GET /users/me`** | Al completar `POST /oauth/token` `200`, `createMediator` extrae `access_token` y guarda su digest SHA-256 vinculado a `(windowId, expiration)` en `boundTokens`. Al llegar `GET /users/me`, valida `Bearer <token>` mediante `crypto.timingSafeEqual` contra el token vinculado y lo consume (`one-time`). | `GET /users/me` con `Bearer ARBITRARY` (incluso con ventana activa) -> `403 token_binding_mismatch` sin tocar red ni consumir presupuesto `users_me`. |
| **Timeout y límite TLS** | `agent: false`, `minVersion: 'TLSv1.2'`, timeout por reloj de `3500 ms` -> `upstream_timeout`. | Verificado en pruebas unitarias y de mediador sintético. |
| **Presupuesto máximo por ventana** | `guard_v3.sql` `consume_egress_call`: máx. `1` `oauth_exchange` (`token_calls`) y máx. `1` `users_me` (`me_calls`) por `window_id`, `generation` y `seller`. | Segunda llamada concurrente o secuencial -> `403 window_call_limit`. |
| **RBAC PostgreSQL** | El contenedor `egress` se autentica como rol mínimo `egress_mediator` (únicamente `SELECT(id,stopped,mode,generation,seller)` en `installation`, `SELECT` en `auth_windows`, `INSERT` en `api_audit`, `EXECUTE` en `consume_egress_call`). | `b3a1synth` (`RBAC_42501_EGRESS_MEDIATOR_OK`): `SELECT` sobre `flows`, `notices`, `panel_sessions`, `permissions`, `journal` y `installation.marker` rechazados con SQLSTATE `42501`. |

---

## 2. Vinculación de extremo a extremo (Sesión -> Flujo -> Ventana -> Vendedor -> Generación)

1. **Sesión `OWNER` (`web` -> `api`):** Cookie `__Host-owner` (HttpOnly, Secure, SameSite=Strict, host-only en `manager.lumaes.store`), verificada contra `panel_sessions` (`revoked=false`, `expires>now()`, `generation=inst.generation`) y CSRF por `timingSafeEqual` + `origin === 'https://manager.lumaes.store'` + `sec-fetch-site === 'same-origin'`.
2. **Flujo OAuth (`api`):** Cada `/start` crea un `grant` indexado en `grantsByStateHash` (TTL 420 s) amarrado a `sessionHash`, `windowId`, `generation`, `seller` (`9007199254740993123` en real) y un par `(code_verifier, code_challenge)` con HMAC/secreto PKCE.
3. **Callback -> Confirmación (`api`):** `/callback` exige cookie de flujo `__Host-ml_oauth`, estado válido en `flows`, no replay y vinculación de sesión. `confirm` cambia atómicamente a `exchanging` solo si `status='returned'`, `session_hash` coincide y la ventana sigue vigente.
4. **Egreso (`api` -> `egress`):** Solo cuando `confirm` entra a `finish()` consume el presupuesto en `egress` pasando `windowId` y comprobando `seller` y `generation` tanto en `api` como dentro de `consume_egress_call` SQL.

---

## 3. Distinción estricta: garantías de aplicación vs. infraestructura

- **Garantías de infraestructura Docker:**
  - `api` no pertenece a ninguna red con salida a Internet (`egress_wan`), por lo que no puede contactar a Mercado Libre de forma directa evitando a `egress`; su único salto saliente es mTLS hacia `https://egress:8443` sobre la red interna `data` (`internal: true`) / `egress_api` (`internal: true`).
  - `receiver`, `web`, `proxy`, `redis` y `postgres` carecen igualmente de salida a Internet.
- **Limitación honesta de `egress_wan`:**
  - `egress_wan` es una red Docker puenteada con salida WAN general (no `internal: true`, ni dispone en `compose.commercial.egress.yaml` de reglas `iptables`/firewall por IP de Mercado Libre debido a direcciones IP dinámicas detrás de CDN/Anycast).
  - En consecuencia, **el bloqueo de destinos arbitrarios y de rutas de lectura/escritura de ventas/mensajería reside en la capa de aplicación de `egress.cjs`**, reforzada por la ausencia de secretos/tokens en el rol `egress_mediator` y por la detención/eliminación del contenedor `egress` (`EgressDown`) cuando concluye la autorización.
