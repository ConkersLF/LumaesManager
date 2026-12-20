# Mediador de egreso comercial (`egress`)

## 1. Arquitectura implementada

El servicio `egress` ([`compose.commercial.egress.yaml`](../../../infrastructure/docker/compose.commercial.egress.yaml), [`server.cjs`](../../../infrastructure/commercial/server.cjs) y [`egress.cjs`](../../../infrastructure/commercial/egress.cjs)) actúa como único punto de salida HTTPS hacia `https://api.mercadolibre.com`:

- **Contenedor:** `lumaescommercial:2a`, `user: "1000:1000"`, `read_only: true`, `cap_drop: [ALL]`, `no-new-privileges: true`, `pids_limit: 96`, `mem_limit: 256m`, `0` puertos publicados al host.
- **Transporte interno:** servidor HTTPS (`minVersion: TLSv1.2`) en `0.0.0.0:8443` sobre la red interna `egress_net`, con TLS mutuo (`requestCert: true`, `rejectUnauthorized: true`) restringido en `POST /mediate` mediante `allowedPeerCn: 'api'` (únicamente `GET /__health_probe` admite la sonda local de `healthcheck.cjs`).
- **`api` como cliente mTLS:** en modo real `AUTORIZACION_PUNTUAL`, `api` exige `EGRESS_URL=https://egress:8443` y el certificado par `egress`, autenticándose con su propio par `api/cert` + `api/key`.
- **Aislamiento de secretos:** `common.cjs` verifica mediante `optionalFile` que el volumen `egresskey` **nunca** contenga `client`, `vault_keys`, `pkce`, `owner_salt`, `owner_digest`, `csrf_key`, `pg_pass`, `archive_pass` ni `db_roles` (`isolated`).

## 2. Validaciones obligatorias previas a cada petición saliente

1. **Par de certificado cliente mTLS (`CN=api`)** y límite de carga de entrada (`<= 32 768` bytes).
2. **Clasificación cerrada (`classifyAndValidate`):** método (`POST /oauth/token` o `GET /users/me`), origen exacto `https://api.mercadolibre.com`, rechazo de literales IP, fragmentos/credenciales en URL, query strings (`?x=1`), `grant_type=refresh_token` (`refresh_blocked`) y parámetros fuera del subconjunto permitido.
3. **Saneamiento de cabeceras (`buildSafeUpstreamHeaders`):** descarta cualquier cabecera arbitraria (`cookie`, `host`, `x-*`, encabezados `Authorization` en `/oauth/token`); únicamente envía `accept: application/json`, `content-type: application/x-www-form-urlencoded` y `content-length` exacto en `POST /oauth/token`, o `accept: application/json` + `authorization: Bearer ...` en `GET /users/me`.
4. **Verificación de ventana en PostgreSQL (`consume_egress_call`):** ejecuta como rol mínimo `egress_mediator` bajo `pg_advisory_xact_lock(22141)` antes de abrir el socket externo:
   - `installation.stopped = false`, `mode = 'AUTORIZACION_PUNTUAL'`, `generation` y `seller` coincidentes.
   - `auth_windows` activa, no expirada y con presupuesto disponible (`token_calls < 1` para `oauth_exchange`; `token_calls = 1 AND me_calls < 1` para `users_me`).
   - El contenedor `egress` también valida `ML_MODE=AUTORIZACION_PUNTUAL` en su propio entorno; si arranca en `PREPARACION` o `DESHABILITADO`, bloquea en proceso con `mode_blocked` antes de consultar red externa.
5. **Validación DNS y no redirección (`createPinnedLookup`):** comprueba que todas las IPs resueltas para `api.mercadolibre.com` sean unicast públicas (`isPublicIp` rechaza `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `100.64.0.0/10`, multicast, `::1`, `fc00::/7`, `fe80::/10` y `::ffff:` mapeadas) y destruye respuestas HTTP `3xx` (`redirect_denied`), timeout de `3000 ms` (`upstream_timeout`) y cuerpos mayores a `65 536` bytes (`response_oversize`).
6. **Sin activación real en F10.2B.3A:** `lumaescommercial` continúa sin `AddEgress` ni servicio `egress` activo (`ML_MODE=PREPARACION`).
